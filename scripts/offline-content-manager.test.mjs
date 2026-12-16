import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manager = readFileSync(new URL("../src/components/OfflineContentManager.tsx", import.meta.url), "utf8");
const database = readFileSync(new URL("../src/data/db.ts", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("offline content manager reports browser quota and local content sizes", () => {
  assert.match(manager, /navigator\.storage\?\.estimate/);
  assert.match(manager, /teacherBytes/);
  assert.match(manager, /personalBytes/);
  assert.match(manager, /Personal learning files/);
  assert.match(manager, /item\.name/);
  assert.match(manager, /usagePercent/);
});

test("teacher download management is scoped to the authenticated owner", () => {
  assert.match(manager, /where\("ownerId"\)\.equals\(currentOwner\)/);
  assert.match(manager, /item\.ownerId !== ownerId/);
  assert.match(database, /teacherResources: "id, resourceId, ownerId, cachedAt"/);
});

test("removing a downloaded teacher copy never deletes personal study work", () => {
  assert.match(manager, /plannerDb\.teacherResources\.delete\(item\.id\)/);
  assert.doesNotMatch(manager, /plannerDb\.resources\.(delete|clear|bulkDelete)/);
  assert.match(manager, /Personal library files, planner records, offline attempts and saved progress are not removed/);
});

test("offline content manager is available in student Settings", () => {
  assert.match(app, /import OfflineContentManager from "\.\/components\/OfflineContentManager"/);
  assert.match(app, /<OfflineContentManager\s*\/>/);
});


test("teacher download storage failures preserve existing local work and refresh storage reporting", () => {
  const library = readFileSync(new URL("../src/components/StudentLibrary.tsx", import.meta.url), "utf8");
  assert.match(library, /QuotaExceededError/);
  assert.match(library, /existing downloads and personal study work have been left untouched/);
  assert.match(library, /studyspace-storage-updated/);
  assert.match(manager, /studyspace-storage-updated/);
});
