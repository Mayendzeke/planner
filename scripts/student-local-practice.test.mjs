import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync("src/components/StudentGamesPage.tsx", "utf8");
const practiceBank = readFileSync("src/data/localGamePractice.ts", "utf8");

test("every scored game has a local practice question bank or local rescue fallback", () => {
  for (const key of [
    "context_clues", "grid_match", "memory_match", "mental_math_sprint",
    "number_sequence_runner", "science_sorter", "spelling_bee", "target_24",
    "time_anchor", "who_am_i", "word_snap",
  ]) assert.match(practiceBank, new RegExp(key));
  assert.match(component, /localPrompts\.the_rescue/);
});

test("scored games without approved content launch local practice", () => {
  assert.match(component, /startLocalPractice\(game\)/);
  assert.match(component, /has_approved_content\s*!==\s*true/);
});

test("local practice is checked on-device and never awards official XP", () => {
  assert.match(component, /session\.localOnly/);
  assert.match(component, /xp_awarded:\s*0/);
  assert.match(component, /does not award official XP/);
});

test("student-facing game states do not display an awaiting-review lock", () => {
  assert.doesNotMatch(component, /AWAITING REVIEW|awaiting fresh educator-reviewed content/i);
  assert.match(component, /PRACTICE MODE/);
});

test("analogue clock hour hand advances by half a degree per minute", () => {
  assert.match(component, /c\.hour_hand\*30\+c\.minute_hand\*0\.5/);
});
