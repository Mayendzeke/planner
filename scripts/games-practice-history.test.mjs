import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const history=readFileSync(new URL("../src/games/practiceHistory.ts",import.meta.url),"utf8");
const shell=readFileSync(new URL("../src/games/GameShell.tsx",import.meta.url),"utf8");
test("practice history is isolated in its own Dexie database and never stores reward or identity fields",()=>{assert.match(history,/studyspace-practice-history/);assert.match(history,/results: "id, gameKey, playedAt"/);assert.doesNotMatch(history,/\b(?:xp|learnerId|userId|answer_key|syncStatus)\s*:/i);assert.match(history,/recordPracticeResult/);});
test("completed practice rounds are stored locally and remain no-XP",()=>{assert.match(shell,/recordPracticeResult/);assert.match(shell,/Practice complete · no XP awarded/);});
