import Dexie, { type Table } from "dexie";
import type { AgeBand, GameKey, GameFinish } from "./types";

export type PracticeRecord = {
  id: string;
  gameKey: GameKey;
  score: number;
  durationMs: number;
  band: AgeBand;
  playedAt: string;
};

class PracticeHistoryDatabase extends Dexie {
  results!: Table<PracticeRecord, string>;
  constructor() {
    super("studyspace-practice-history");
    this.version(1).stores({ results: "id, gameKey, playedAt" });
  }
}

const db = new PracticeHistoryDatabase();
const makeId = () => typeof crypto !== "undefined" && "randomUUID" in crypto
  ? crypto.randomUUID()
  : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);

/** Device-local history only. This record has no XP, learner ID or sync status. */
export async function recordPracticeResult(input: {
  gameKey: GameKey;
  result: GameFinish;
  band: AgeBand;
}): Promise<void> {
  await db.results.add({
    id: makeId(),
    gameKey: input.gameKey,
    score: Math.max(0, Math.round(input.result.score)),
    durationMs: Math.max(0, Math.round(input.result.durationMs)),
    band: input.band,
    playedAt: new Date().toISOString(),
  });
}

export async function getPracticeHistory(): Promise<PracticeRecord[]> {
  return db.results.orderBy("playedAt").reverse().toArray();
}
