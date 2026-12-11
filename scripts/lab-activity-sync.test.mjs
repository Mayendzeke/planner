import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sync = await readFile(new URL("../src/lib/labActivitySync.ts", import.meta.url), "utf8");
const runner = await readFile(new URL("../src/components/LabActivityRunner.tsx", import.meta.url), "utf8");
const persistence = await readFile(new URL("../src/lib/labActivityPersistence.ts", import.meta.url), "utf8");

test("activity sync reuses the existing learner-owned formative attempt table", () => {
  assert.match(sync, /from\("lab_practice_attempts"\)\.upsert/);
  for (const field of ["activity_id", "correct", "hints_used", "assessment_type", "assignment_id"]) {
    assert.ok(sync.includes(field));
  }
  assert.match(sync, /learner_id: attempt\.studentId/);
});

test("activity sync keeps open-ended work unmarked and never assigns official scores", () => {
  assert.match(sync, /correct: attempt\.correct/);
  assert.match(sync, /score: null/);
  assert.match(sync, /percentage: null/);
  assert.match(sync, /result: \{ correct: attempt\.correct \}/);
});

test("offline activity attempts retry on reconnect and recover interrupted syncing records", () => {
  assert.match(runner, /addEventListener\("online", onOnline\)/);
  assert.match(runner, /listPendingLabActivityAttempts/);
  assert.match(persistence, /anyOf\("local", "error", "syncing"\)/);
});
