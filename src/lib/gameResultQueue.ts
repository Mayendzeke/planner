import { getPlannerDatabaseForUser, type OfflineGameResult } from "../data/db";
import { isCanonicalGameSessionId, isRetryableGameSubmissionError } from "./gameQueuePolicy.js";
import { supabase } from "./supabase";

export type GameSubmission = {
  sessionId: string;
  gameKey: string;
  answer: unknown;
  durationSeconds: number;
};

export type GameQueueSummary = {
  pending: number;
  syncing: number;
  synced: number;
  failed: number;
};

function firstRow<T>(value: T[] | T | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

export async function queueGameResult(ownerId: string, submission: GameSubmission): Promise<OfflineGameResult> {
  if (!isCanonicalGameSessionId(submission.sessionId) || !/^[a-z0-9_]{2,60}$/.test(submission.gameKey)) {
    throw new Error("A valid game session is required.");
  }
  if (submission.answer === null || submission.answer === undefined) throw new Error("Enter an answer before saving this round.");
  const encodedAnswer = JSON.stringify(submission.answer);
  if (!encodedAnswer || encodedAnswer.length > 4096) throw new Error("This answer is too large to save.");
  if (!Number.isInteger(submission.durationSeconds) || submission.durationSeconds < 1 || submission.durationSeconds > 3600) {
    throw new Error("The game duration is outside the allowed range.");
  }
  const db = getPlannerDatabaseForUser(ownerId);
  const now = new Date().toISOString();
  const record: OfflineGameResult = {
    id: submission.sessionId,
    sessionId: submission.sessionId,
    gameKey: submission.gameKey,
    answer: submission.answer,
    durationSeconds: submission.durationSeconds,
    status: "pending",
    attempts: 0,
    createdAt: now,
    updatedAt: now,
  };
  return db.transaction("rw", db.gameResults, async () => {
    const existing = await db.gameResults.get(submission.sessionId);
    if (existing) return existing;
    await db.gameResults.add(record);
    return record;
  });
}

export async function syncPendingGameResults(ownerId: string, limit = 10): Promise<{ synced: number; failed: number; remaining: number }> {
  const db = getPlannerDatabaseForUser(ownerId);
  if (!supabase || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: 0, failed: 0, remaining: await db.gameResults.where("status").anyOf("pending", "failed").count() };
  }
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || authData.user?.id !== ownerId) {
    throw new Error("Sign in as the learner who owns these saved game results before syncing them.");
  }

  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  const staleBefore = Date.now() - 5 * 60 * 1000;
  const interrupted = await db.gameResults.where("status").equals("syncing").toArray();
  for (const item of interrupted) {
    if (new Date(item.updatedAt).getTime() < staleBefore) {
      await db.gameResults.update(item.id, { status: "pending", retryable: true, updatedAt: new Date().toISOString() });
    }
  }
  const pending = await db.gameResults.where("status").equals("pending").sortBy("createdAt");
  let synced = 0;
  let failed = 0;

  for (const item of pending.slice(0, safeLimit)) {
    const claimed = await db.transaction("rw", db.gameResults, async () => {
      const latest = await db.gameResults.get(item.id);
      if (!latest || latest.status !== "pending") return null;
      const attempts = latest.attempts + 1;
      await db.gameResults.update(item.id, { status: "syncing", attempts, updatedAt: new Date().toISOString() });
      return { ...latest, attempts };
    });
    if (!claimed) continue;
    if (item.gameKey === "the_rescue" && typeof item.answer === "string") {
      const letters = [...new Set(item.answer.toLowerCase().replace(/[^a-z]/g, "").split(""))];
      let guessFailed = false;
      for (const letter of letters) {
        const { error: guessError } = await supabase.rpc("guess_studyspace_game_letter", {
          p_session_id: item.sessionId,
          p_letter: letter,
        });
        if (guessError) {
          await db.gameResults.update(item.id, {
            status: "failed",
            retryable: isRetryableGameSubmissionError(guessError.code),
            lastError: guessError.message.slice(0, 240),
            updatedAt: new Date().toISOString(),
          });
          failed += 1;
          guessFailed = true;
          break;
        }
      }
      if (guessFailed) continue;
    }

    let data: unknown;
    let error: { code?: string; message: string } | null = null;
    try {
      const response = await supabase.rpc("submit_studyspace_game_with_badges", {
        p_session_id: item.sessionId,
        p_answer: item.answer,
        p_duration_seconds: item.durationSeconds,
      });
      data = response.data;
      error = response.error;
    } catch (requestError) {
      await db.gameResults.update(item.id, {
        status: "failed", retryable: true,
        lastError: requestError instanceof Error ? requestError.message.slice(0, 240) : "Temporary network error",
        updatedAt: new Date().toISOString(),
      });
      failed += 1;
      continue;
    }

    if (error) {
      const retryable = isRetryableGameSubmissionError(error.code);
      await db.gameResults.update(item.id, {
        status: "failed", retryable,
        lastError: error.message.slice(0, 240),
        updatedAt: new Date().toISOString(),
      });
      failed += 1;
      continue;
    }

    const result = firstRow(data as Array<{ score: number; max_score: number; xp_awarded: number; total_xp?: number; level?: number; new_badges?: unknown }> | { score: number; max_score: number; xp_awarded: number; total_xp?: number; level?: number; new_badges?: unknown } | null);
    if (!result || typeof result.score !== "number" || typeof result.max_score !== "number" || typeof result.xp_awarded !== "number") {
      await db.gameResults.update(item.id, {
        status: "failed", retryable: true,
        lastError: "The game server returned an incomplete result.",
        updatedAt: new Date().toISOString(),
      });
      failed += 1;
      continue;
    }

    await db.gameResults.update(item.id, {
      status: "synced",
      answer: null,
      score: result.score,
      maxScore: result.max_score,
      xpAwarded: result.xp_awarded,
      totalXp: typeof result.total_xp === "number" ? result.total_xp : undefined,
      level: typeof result.level === "number" ? result.level : undefined,
      newBadges: Array.isArray(result.new_badges) ? result.new_badges.map((badge) => typeof badge === "string" ? badge : badge && typeof badge === "object" ? String((badge as {name?: string; display_name?: string; badge_key?: string}).name ?? (badge as {display_name?: string}).display_name ?? (badge as {badge_key?: string}).badge_key ?? "") : "").filter(Boolean) : [],
      retryable: false,
      lastError: undefined,
      updatedAt: new Date().toISOString(),
    });
    synced += 1;
  }

  const remaining = await db.gameResults.where("status").anyOf("pending", "failed", "syncing").count();
  return { synced, failed, remaining };
}

export async function retryFailedGameResults(ownerId: string): Promise<number> {
  const db = getPlannerDatabaseForUser(ownerId);
  const failed = (await db.gameResults.where("status").equals("failed").toArray()).filter(item => item.retryable !== false);
  let retried = 0;
  await db.transaction("rw", db.gameResults, db.gameChallenges, async () => {
    for (const item of failed) {
      const challenge = await db.gameChallenges.get(item.sessionId);
      if (challenge && new Date(challenge.expiresAt).getTime() <= Date.now()) {
        await db.gameResults.update(item.id, {
          answer: null,
          retryable: false,
          lastError: "This challenge expired before it could be verified. Start a new round for a fresh score.",
          updatedAt: new Date().toISOString(),
        });
        continue;
      }
      await db.gameResults.update(item.id, {
        status: "pending",
        retryable: true,
        lastError: undefined,
        updatedAt: new Date().toISOString(),
      });
      retried += 1;
    }
  });
  return retried;
}

export async function getGameQueueSummary(ownerId: string): Promise<GameQueueSummary> {
  const db = getPlannerDatabaseForUser(ownerId);
  const [pending, syncing, synced, failed] = await Promise.all([
    db.gameResults.where("status").equals("pending").count(),
    db.gameResults.where("status").equals("syncing").count(),
    db.gameResults.where("status").equals("synced").count(),
    db.gameResults.where("status").equals("failed").count(),
  ]);
  return { pending, syncing, synced, failed };
}
