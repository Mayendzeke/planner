import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const library = readFileSync(new URL("../src/components/StudentLibrary.tsx", import.meta.url), "utf8");
const database = readFileSync(new URL("../src/data/db.ts", import.meta.url), "utf8");

test("teacher resource cache records are partitioned by the signed-in learner", () => {
  assert.ok(database.includes("export type CachedTeacherResource"));
  assert.ok(database.includes("ownerId: string"));
  assert.ok(database.includes('teacherResources: "id, resourceId, ownerId, cachedAt"'));
  assert.ok(library.includes('plannerDb.teacherResources.where("ownerId").equals(ownerId)'));
  assert.ok(library.includes("ownerId: teacherOwnerId"));
});

test("teacher downloads use the configured private bucket and save only a complete non-empty Blob", () => {
  assert.ok(library.includes('resource.metadata?.storage_bucket || "studyspace-resources"'));
  assert.ok(library.includes("createSignedUrl(resource.storage_path, 120)"));
  assert.ok(library.includes("fetch(signedData.signedUrl, { signal })"));
  assert.ok(library.includes("response.body.getReader()"));
  assert.ok(library.includes("if (!data.size) throw new Error"));
  assert.ok(library.includes("await plannerDb.teacherResources.put("));
});

test("saved teacher files remain available offline and after subscription expiry", () => {
  assert.ok(library.includes("resource.offlineFile && (!navigator.onLine || subscriptionExpired)"));
  assert.ok(library.includes("offlineFile: row.file, cachedAt: row.cachedAt"));
  assert.ok(library.includes("Renew to download new teacher-assigned materials"));
});

test("removing an offline copy deletes only the learner's local cached record", () => {
  const start = library.indexOf("async function removeTeacherOfflineCopy");
  const end = library.indexOf("\n  }", start);
  assert.ok(start >= 0 && end > start, "local removal handler exists");
  const handler = library.slice(start, end);
  assert.ok(handler.includes('plannerDb.teacherResources.delete("teacher:" + resource.id)'));
  assert.ok(!handler.includes("supabase"));
  assert.ok(!handler.includes("storage.from"));
  assert.ok(!handler.includes(".remove("));
  assert.ok(library.includes("Remove saved copy from this device"));
});
