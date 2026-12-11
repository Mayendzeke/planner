import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const db = await readFile(new URL("../src/data/db.ts", import.meta.url), "utf8");
const persistence = await readFile(new URL("../src/lib/labActivityPersistence.ts", import.meta.url), "utf8");
const contract = await readFile(new URL("../src/types/labLearning.ts", import.meta.url), "utf8");

test("Lab activity attempts use the learner-isolated Dexie database", () => {
  assert.match(db, /labActivityAttempts: "id, studentId, activityId, status, syncStatus, createdAt"/);
  assert.match(db, /labActivityAttempts!: EntityTable<LabActivityAttemptRecord, "id">/);
  assert.match(persistence, /getPlannerDatabaseForUser\(id\)\.labActivityAttempts/);
});

test("offline attempt writes are local-first and reject missing learner identity", () => {
  assert.match(persistence, /syncStatus: "local"/);
  assert.match(persistence, /A signed-in learner is required/);
  assert.match(persistence, /record\.assessmentType/);
});

test("attempt reads and deletes enforce learner ownership", () => {
  assert.match(persistence, /rows\.filter\(row => row\.studentId === studentId\)/);
  assert.match(persistence, /existing\.studentId !== studentId/);
  assert.match(persistence, /if \(!existing \|\| existing\.studentId !== studentId\) return/);
});

test("Lab practice remains explicitly separate from official assessment marks", () => {
  assert.match(contract, /Always formative; never map this field to an official mark/);
  assert.match(contract, /"personal_practice" \| "assigned_practical"/);
});
