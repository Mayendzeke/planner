import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const hub = readFileSync("src/games/GamesHub.tsx", "utf8");
const shell = readFileSync("src/games/VerifiedGameShell.tsx", "utf8");
const keys = readFileSync("src/games/verifiedGameKeys.ts", "utf8");
const queue = readFileSync("src/lib/gameResultQueue.ts", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const flags = readFileSync("src/games/featureFlags.ts", "utf8");

test("all twelve scored practice games map to the server catalogue", () => {
  for (const key of [
    "target24", "mental-math", "sequence-runner", "grid-match", "the-rescue",
    "word-snap", "context-clues", "spelling-bee", "time-anchor", "who-am-i",
    "memory-match", "science-sorter"
  ]) assert.match(keys, new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(keys, /charades|taboo/);
});

test("GamesHub only offers verified play when the server reports approved content", () => {
  assert.match(hub, /get_studyspace_game_catalog_with_availability/);
  assert.match(hub, /hasVerified\s*=\s*typeof navigator !== "undefined" && navigator\.onLine && availabilityStatus === "ready" && isGameFeatureEnabled\("verified"\).*verifiedAvailability/);
  assert.match(hub, /VerifiedGameShell/);
  assert.match(hub, /mode:\s*"practice"/);
});

test("the verified challenge uses server start, answer and badge-result workflows", () => {
  assert.match(shell, /start_studyspace_game/);
  assert.match(shell, /submit verified answer/i);
  assert.match(shell, /queueGameResult/);
  assert.match(shell, /syncPendingGameResults/);
  assert.match(queue, /submit_studyspace_game_with_badges/);
  assert.match(queue, /guess_studyspace_game_letter/);
});

test("official XP is read from the server result, never calculated in the browser", () => {
  assert.match(shell, /xp_awarded:\s*saved\.xpAwarded/);
  assert.doesNotMatch(shell, /Math\.(round|floor|ceil)\([^\n]*xp/i);
});

test("the active Student route passes the authenticated learner id into GamesHub", () => {
  assert.match(app, /<GamesHub\s+profile=\{profile\}\s+ownerId=\{cloudUserId\}/);
});

test("verified mode is enabled behind server-side approved-content eligibility", () => {
  assert.match(flags, /verified:\s*true/);
  assert.match(hub, /verifiedAvailability\[g\.key\]\s*===\s*true/);
});
