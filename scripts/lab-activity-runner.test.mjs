import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const runner = await readFile(new URL("../src/components/LabActivityRunner.tsx", import.meta.url), "utf8");
const types = await readFile(new URL("../src/types/labLearning.ts", import.meta.url), "utf8");
const validation = await readFile(new URL("../src/lib/labActivity.ts", import.meta.url), "utf8");

test("activity runner persists learner-owned formative attempts offline-first", () => {
  assert.match(runner, /saveLabActivityAttempt/);
  assert.match(runner, /assessmentType/);
  assert.match(runner, /studentId/);
  assert.match(runner, /status,/);
});

test("activity runner reveals hints progressively and supports retakes", () => {
  assert.match(runner, /revealNextLabHint/);
  assert.match(runner, /activity\.hints\.slice\(0, hintState\.revealedCount\)/);
  assert.match(runner, /function retake\(\)/);
});

test("activities without an answer key remain open for tutor review", () => {
  assert.match(runner, /if \(activity\.expectedAnswer === undefined\) return null/);
  assert.match(runner, /not auto-marked/);
});

test("every activity must declare a learning objective and learner-facing prompt", () => {
  assert.match(types, /objective: string/);
  assert.match(types, /prompt: string/);
  assert.match(validation, /A learning objective is required/);
  assert.match(validation, /A learner-facing prompt is required/);
});

test("submitted activity attempts store the real submission timestamp", async () => {
  const sync = await readFile(new URL("../src/lib/labActivitySync.ts", import.meta.url), "utf8");
  assert.match(runner, /submittedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(sync, /submitted_at: submitted \? \(record\.submittedAt \?\? record\.createdAt\) : null/);
});
