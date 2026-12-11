import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const hub = await readFile(new URL("../src/components/LabLearningHub.tsx", import.meta.url), "utf8");
const persistence = await readFile(new URL("../src/lib/labActivityPersistence.ts", import.meta.url), "utf8");

test("cloud sync only marks durable attempts synced after Supabase upsert succeeds", () => {
  const upsert = hub.indexOf('supabase.from("lab_practice_attempts").upsert');
  const success = hub.indexOf('setLabActivityAttemptSyncStatus(studentId, item.id, "synced")', upsert);
  assert.ok(upsert >= 0);
  assert.ok(success > upsert);
  assert.match(hub.slice(upsert, success), /if \(!syncError\)/);
});

test("failed cloud sync leaves attempts pending for retry", () => {
  assert.match(persistence, /syncStatus: "local"/);
  assert.match(persistence, /anyOf\("local", "error"\)/);
  assert.match(hub, /onOnline/);
  assert.match(hub, /onFocus/);
});

test("sync status changes verify the attempt belongs to the active learner", () => {
  assert.match(persistence, /existing\.studentId !== studentId/);
});
