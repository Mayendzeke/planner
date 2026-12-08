import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const db = readFileSync(new URL("../src/data/db.ts", import.meta.url), "utf8");
const queue = readFileSync(new URL("../src/lib/gameResultQueue.ts", import.meta.url), "utf8");

test("Dexie v8 adds an account-scoped game result queue without changing cloud sync entities", () => {
  assert.match(db, /this\.version\(8\)\.stores/);
  assert.match(db, /gameResults: "id, sessionId, gameKey, status, createdAt"/);
  assert.match(db, /gameResults!: EntityTable<OfflineGameResult, "id">/);
  assert.match(db, /GameResultStatus = "pending" \| "syncing" \| "synced" \| "failed"/);
  assert.doesNotMatch(db.slice(db.indexOf("export type CloudSyncEntity"), db.indexOf("export type CloudTombstone")), /gameResults/);
});

test("offline submissions persist under the authenticated account and use session IDs for idempotency", () => {
  assert.match(queue, /getPlannerDatabaseForUser\(ownerId\)/);
  assert.match(queue, /id: submission\.sessionId/);
  assert.match(queue, /db\.transaction\("rw", db\.gameResults/);
  assert.match(queue, /submit_studyspace_game/);
  assert.match(queue, /encodedAnswer.length > 4096/);
  assert.match(queue, /supabase\.auth\.getUser\(\)/);
  assert.match(queue, /authData\.user\?\.id !== ownerId/);
  assert.match(queue, /submission\.gameKey/);
});

test("queue retries preserve server-authoritative scoring and expose durable states", () => {
  assert.match(queue, /status: "syncing"/);
  assert.match(queue, /status: "failed"/);
  assert.match(queue, /status: "synced"/);
  assert.match(queue, /status: "synced",[\s\S]*?answer: null/);
  assert.match(queue, /xpAwarded: result\.xp_awarded/);
  assert.match(queue, /retryFailedGameResults/);
  assert.match(queue, /typeof navigator !== "undefined" && !navigator\.onLine/);
});

test("server maximum scores are stored and exposed in the typed offline result", () => {
  assert.match(db, /maxScore\?: number/);
  assert.match(queue, /maxScore: result\.max_score/);
});
