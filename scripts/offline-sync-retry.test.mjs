import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const games = readFileSync("src/components/StudentGamesPage.tsx", "utf8");
const labs = readFileSync("src/components/LabActivityRunner.tsx", "utf8");

test("game results retry after reconnect, tab return and periodic recovery", () => {
  assert.match(games, /await retryFailedGameResults\(ownerId\)/);
  assert.match(games, /await syncPendingGameResults\(ownerId\)/);
  assert.match(games, /window\.addEventListener\("online",onOnline\)/);
  assert.match(games, /document\.addEventListener\("visibilitychange",onVisible\)/);
  assert.match(games, /window\.setInterval\(\(\)=>\{void syncQueue\(\);\},30000\)/);
  assert.match(games, /let syncing=false/);
});

test("Lab attempts retry after reconnect, tab return and periodic recovery", () => {
  assert.match(labs, /listPendingLabActivityAttempts\(studentId\)/);
  assert.match(labs, /window\.addEventListener\("online", onOnline\)/);
  assert.match(labs, /document\.addEventListener\("visibilitychange", onVisible\)/);
  assert.match(labs, /window\.setInterval\(\(\) => \{ void syncPending\(\); \}, 30000\)/);
  assert.match(labs, /let syncing = false/);
  assert.match(labs, /Pending records remain local and are retried on reconnect, tab return or timer/);
});
