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
  assert.match(app, /lazy\(\(\) => recoverableLazyImport\(\(\) => import\("\.\/components\/OfflineContentManager"\)/);
  assert.match(app, /<OfflineContentManager\s*\/>/);
});


test("teacher download storage failures preserve existing local work and refresh storage reporting", () => {
  const library = readFileSync(new URL("../src/components/StudentLibrary.tsx", import.meta.url), "utf8");
  assert.match(library, /QuotaExceededError/);
  assert.match(library, /existing downloads and personal study work have been left untouched/);
  assert.match(library, /studyspace-storage-updated/);
  assert.match(manager, /studyspace-storage-updated/);
});

test("teacher offline downloads stream byte progress and support cancellation", () => {
  const library = readFileSync(new URL("../src/components/StudentLibrary.tsx", import.meta.url), "utf8");
  assert.match(library, /createSignedUrl\(resource\.storage_path, 120\)/);
  assert.match(library, /fetch\(signedData\.signedUrl, \{ signal \}\)/);
  assert.match(library, /response\.body\.getReader\(\)/);
  assert.match(library, /onProgress\?\.\(loaded, total\)/);
  assert.match(library, /new AbortController\(\)/);
  assert.match(library, /cancelTeacherDownload/);
  assert.match(library, /Cancel download/);
  assert.match(library, /Download cancelled\. No incomplete file was saved/);
  assert.match(library, /teacherDownloadProgress\.phase === "saving" \? "Saving for offline use…" : "Downloading · "\+formatSize\(teacherDownloadProgress\.loaded\)/);
  assert.doesNotMatch(library, /storage\.from\(bucket\)\.download\(resource\.storage_path\)/);
});

test("a cancelled or failed stream cannot replace an existing offline copy", () => {
  const library = readFileSync(new URL("../src/components/StudentLibrary.tsx", import.meta.url), "utf8");
  const streamEnd = library.indexOf("if (signal?.aborted) throw new DOMException(\"Download cancelled\", \"AbortError\");");
  const cacheWrite = library.indexOf("await plannerDb.teacherResources.put", streamEnd);
  assert.ok(streamEnd >= 0 && cacheWrite > streamEnd);
  assert.match(library.slice(streamEnd, cacheWrite), /const data = new Blob/);
  assert.match(library, /signal\?\.aborted/);
  assert.match(library, /QuotaExceededError/);
  assert.match(library, /existing downloads and personal study work have been left untouched/);
});


test("offline content inventory clears immediately on sign-out and account switch", () => {
  assert.match(manager, /client\?\.auth\.onAuthStateChange\(\(event, session\) => \{/);
  assert.match(manager, /event !== "SIGNED_OUT" && !\(event === "SIGNED_IN" && session\)/);
  assert.match(manager, /setOwnerId\(null\);\s*setTeacherFiles\(\[\]\);\s*setPersonalFiles\(\[\]\);\s*setReadingBooks\(\[\]\)/);
  assert.match(manager, /if \(event === "SIGNED_IN"\) window\.setTimeout\(\(\) => \{ void refresh\(\); \}, 0\)/);
  assert.match(manager, /subscription\?\.unsubscribe\(\)/);
});


test("offline inventory resolves the session and switches databases before reading personal files", () => {
  assert.match(manager, /setPlannerDbUser, type CachedTeacherResource/);
  const sessionLookup = manager.indexOf("supabase.auth.getSession()");
  const databaseSwitch = manager.indexOf("setPlannerDbUser(currentOwner)");
  const personalRead = manager.indexOf("plannerDb.resources.toArray()");
  assert.ok(sessionLookup >= 0 && databaseSwitch > sessionLookup && personalRead > databaseSwitch,
    "session must be resolved, then the owner database selected, before personal files are read");
  assert.match(manager, /setPersonalFiles\(\[\]\);\s*setReadingBooks\(\[\]\);\s*setStorage\(null\);/);
});
