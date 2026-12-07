import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const registry = readFileSync(new URL("../src/games/registry.ts", import.meta.url), "utf8");
const hub = readFileSync(new URL("../src/games/GamesHub.tsx", import.meta.url), "utf8");
const shell = readFileSync(new URL("../src/games/GameShell.tsx", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

const expectedKeys = [
  "target24", "mental-math", "sequence-runner", "grid-match", "the-rescue",
  "word-snap", "context-clues", "spelling-bee", "time-anchor", "who-am-i",
  "memory-match", "science-sorter", "charades", "taboo"
];

test("the registry exposes all 14 supplied games exactly once", () => {
  const keys = [...registry.matchAll(/key: "([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(keys, expectedKeys);
  assert.equal(new Set(keys).size, 14);
});

test("all games are practice-first and the active hub never imports a reward queue", () => {
  assert.match(hub, /import \{ GAMES, gameByKey \} from "\.\/registry"/);
  assert.doesNotMatch(hub, /from "\.\/queue"/);
  assert.doesNotMatch(hub, /startGameSync|pendingResultCount|submitGameResult/);
  assert.match(hub, /Practice games/);
  assert.match(shell, /Practice mode · no XP/);
  assert.doesNotMatch(shell, /submitGameResult|xpGranted|status: "queued"/);
  assert.match(shell, /no XP is awarded/i);
});

test("Student navigation uses the local GamesHub without disturbing other pages", () => {
  assert.match(app, /const GamesHub = lazy\(\(\) => import\("\.\/games\/GamesHub"\)\)/);
  assert.match(app, /page==="Games"&&<GamesHub profile=\{profile\}\/>/);
  assert.match(app, /page==="My Level & Badges"&&<StudentGamificationPage\/>/);
});
