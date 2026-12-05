import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/components/StudentGamificationPage.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/components/StudentGamificationPage.css", import.meta.url), "utf8");

test("levels and badges are integrated into the existing Student navigation", () => {
  assert.match(app, /My Level & Badges/);
  assert.match(app, /StudentGamificationPage/);
  assert.match(page, /get_studyspace_gamification_summary/);
  assert.match(page, /get_studyspace_my_badges/);
});

test("leaderboard preference is opt-in and uses server RPCs", () => {
  assert.match(page, /get_studyspace_leaderboard_visibility/);
  assert.match(page, /set_studyspace_leaderboard_visibility/);
  assert.match(page, /get_studyspace_leaderboard/);
  assert.match(page, /checked=\{visible\}/);
});

test("learner-facing leaderboard UI does not display private account identifiers", () => {
  assert.match(page, /display_name/);
  assert.match(page, /institution/);
  assert.match(page, /total_xp/);
  assert.doesNotMatch(page, /student_id|learner_id|auth\.uid/i);
});

test("gamification UI includes responsive and reduced-motion styling", () => {
  assert.match(styles, /@media\(max-width:560px\)/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
});


test("level progress shows remaining XP rather than the full level interval", () => {
  assert.match(page, /const xpRemaining = summary \? Math\.max\(0, summary\.xp_for_next_level - summary\.xp_into_level\) : 0/);
  assert.match(page, /\{xpRemaining\.toLocaleString\(\)\} XP to next level/);
  assert.doesNotMatch(page, /summary\.xp_for_next_level\.toLocaleString\(\) XP to next level/);
});
