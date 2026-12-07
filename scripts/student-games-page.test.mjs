import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/components/StudentGamesPage.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/components/StudentGamesPage.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const db = readFileSync(new URL("../src/data/db.ts", import.meta.url), "utf8");
const queue = readFileSync(new URL("../src/lib/gameResultQueue.ts", import.meta.url), "utf8");

test("Games is a first-class Student navigation page and receives the authenticated owner", () => {
  assert.match(app, /"Games" \|/);
  assert.match(app, /\{ name: "Games", icon: Gamepad2 \}/);
  assert.match(app, /\{ name: "My Level & Badges", icon: Trophy \}/);
  assert.match(app, /page==="Games"&&<StudentGamesPage ownerId=\{cloudUserId\}/);
});

test("game hub loads only the server catalogue and starts scored games through server RPC", () => {
  assert.match(page, /get_studyspace_game_catalog_with_availability/);
  assert.match(page, /start_studyspace_game/);
  assert.match(queue, /submit_studyspace_game/);
  assert.match(page, /guess_studyspace_game_letter/);
  assert.match(page, /verifyLearnerOwner/);
  assert.match(page, /data.user\?\.id!==ownerId/);
  assert.match(page, /saved\?\.status==="synced"/);
  assert.match(page, /answer_type==="letter_guess"/);
  assert.match(page, /queueGameResult/);
  assert.match(page, /game_mode==="local_only"/);
});

test("offline challenge cache and local result queue are account-scoped and durable", () => {
  assert.match(db, /this\.version\(9\)\.stores/);
  assert.match(db, /this\.version\(10\)\.stores/);
  assert.match(db, /gameChallenges: "id, sessionId, gameKey, expiresAt, createdAt"/);
  assert.match(db, /gameCatalog: "game_key, game_mode, cachedAt"/);
  assert.match(page, /db\.gameCatalog\.bulkPut/);
  assert.match(page, /getPlannerDatabaseForUser\(ownerId\)/);
  assert.match(page, /No unused saved challenge is available offline/);
  assert.match(queue, /status: "pending"/);
  assert.match(queue, /status: "syncing"/);
  assert.match(queue, /status: "synced"/);
  assert.match(queue, /status: "failed"/);
  assert.match(queue, /staleBefore/);
  assert.match(queue, /latest\.status !== "pending"/);
  assert.match(queue, /guess_studyspace_game_letter/);
});

test("local-only pass-and-play prompts never enter the scored result queue", () => {
  assert.match(page, /PASS AND PLAY · LOCAL ONLY/);
  assert.match(page, /does not award XP or send data to Study Space/);
  assert.match(page, /if\(game\.game_mode==="local_only"\)/);
});


test("Games has a clear page title and does not claim syllabus alignment for general starter rounds", () => {
  assert.match(app, /page==="Games"\?"Games"/);
  assert.match(app, /page==="Games"\?"Play, practise and build skills through short challenges\."/);
  const disclaimer = "English starter rounds are general skill-building practice, not syllabus-specific exam questions.";
  assert.equal(page.split(disclaimer).length - 1, 1);
  assert.doesNotMatch(page, /curriculum-friendly|syllabus-aligned/i);
});


test("The Rescue offers offline local practice while server-scored rounds remain online", () => {
  assert.match(page, /game\.game_key==="the_rescue"&&!online/);
  assert.match(page, /localPrompts\.the_rescue/);
  assert.match(page, /OFFLINE PRACTICE · LOCAL ONLY/);
  assert.match(page, /This local round does not award XP/);
  assert.match(page, /The Rescue also has offline local practice/);
  assert.match(page, /disabled=\{busy\}/);
  assert.doesNotMatch(page, /Online required/);
});

test("game cards identify subject and skill without inventing per-round difficulty", () => {
  assert.match(page, /const gameLearningInfo/);
  assert.match(page, /gameLearningInfo\[game\.game_key\]\?\.subject/);
  assert.match(page, /gameLearningInfo\[game\.game_key\]\?\.skill/);
  assert.match(page, /Difficulty varies by round/);
  assert.match(styles, /\.ss-game-meta/);
});

test("scored games without approved questions show an educator-review notice", () => {
  assert.match(page, /No approved question is available for this game yet/);
  assert.match(page, /Verified rounds are temporarily unavailable/);
  assert.match(page, /Local practice activities remain available/);
});

test("unreviewed scored games are visible but cannot be started", () => {
  assert.match(page, /has_approved_content!==true/);
  assert.match(page, /VERIFIED CONTENT UNAVAILABLE/);
  assert.match(page, /Verified play unavailable/);
  assert.match(page, /get_studyspace_game_catalog_with_availability/);
});

test("offline preparation includes only approved scored games", () => {
  assert.match(page, /game\.has_approved_content===true/);
  assert.match(page, /Verified rounds are temporarily unavailable/);
  assert.match(page, /games\.some\(game=>game\.game_mode==="scored"&&game\.game_key!=="the_rescue"&&game\.has_approved_content===true\)/);
});
