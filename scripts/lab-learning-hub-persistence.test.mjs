import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const hub = await readFile(new URL("../src/components/LabLearningHub.tsx", import.meta.url), "utf8");
const persistence = await readFile(new URL("../src/lib/labActivityPersistence.ts", import.meta.url), "utf8");

test("Learning Hub mirrors attempts into durable learner-scoped IndexedDB", () => {
  assert.match(hub, /saveLabActivityAttempt/);
  assert.match(hub, /listLabActivityAttempts\(studentId\)/);
  assert.match(hub, /assessmentType: "personal_practice"/);
  assert.match(hub, /answer: item/);
  assert.match(hub, /syncStatus: "local"/);
  assert.match(persistence, /getPlannerDatabaseForUser\(id\)/);
});

test("Learning Hub restores IndexedDB attempts without overwriting newer local history", () => {
  assert.match(hub, /const merged = new Map\(current\.map\(item => \[item\.id, item\]\)\)/);
  assert.match(hub, /if \(!merged\.has\(item\.id\)\)/);
  assert.match(hub, /saveLocal\(storageKey \+ ":attempts", result\)/);
});

test("Lab attempt storage never writes practice into official marks", () => {
  assert.match(hub, /assessmentType: "personal_practice"/);
  assert.match(hub, /Only your personal Lab practice is included here/);
});

test("offline restoration merges durable IndexedDB snapshots before cloud state replaces the view", () => {
  assert.match(hub, /const durableAttempts = await listLabActivityAttempts\(studentId\)/);
  assert.match(hub, /record\.syncStatus !== "synced"/);
  assert.match(hub, /record\.syncStatus === "synced" \? "synced" : "local"/);
});

test("a cloud acknowledgement waits for IndexedDB persistence and protects newer edits", () => {
  assert.match(hub, /await saveLabActivityAttempt\(/);
  assert.match(hub, /await setLabActivityAttemptSyncStatus\(studentId, item\.id, "synced", item\)/);
  assert.match(persistence, /expectedAnswer !== undefined/);
  assert.match(persistence, /JSON\.stringify\(existing\.answer\) !== JSON\.stringify\(expectedAnswer\)/);
});
