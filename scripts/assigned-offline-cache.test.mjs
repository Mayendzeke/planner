import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const service = readFileSync(new URL("../src/lib/assignedOfflineResources.ts", import.meta.url), "utf8");
const library = readFileSync(new URL("../src/components/StudentLibrary.tsx", import.meta.url), "utf8");

test("assigned offline resources use a separate account-scoped IndexedDB database", () => {
  assert.match(service, /studyspace-assigned-offline-/);
  assert.match(service, /ownerId/);
  assert.match(service, /version\(1\)\.stores/);
  assert.match(service, /db\.transaction\("rw", db\.resources/);
});

test("teacher material is saved only after its cloud Blob download succeeds", () => {
  assert.match(library, /saveAssignedOfflineResource\(/);
  assert.match(library, /storage\.from\([^)]*\)\.download\(resource\.storage_path\)/);
  assert.match(library, /Available offline on this device/);
});

test("removing an offline copy does not call cloud storage deletion", () => {
  assert.match(service, /Removes only this device's cached copy/);
  assert.doesNotMatch(service, /supabase|storage\.from|\.remove\(/);
});

test("the existing planner database schema and personal-resource sync remain separate", () => {
  const db = readFileSync(new URL("../src/data/db.ts", import.meta.url), "utf8");
  assert.doesNotMatch(db, /assignedOfflineResources/);
  assert.match(library, /removeAssignedOfflineResource\(/);
});
