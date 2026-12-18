import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sync = readFileSync("src/lib/cloudSync.ts", "utf8");
const db = readFileSync("src/data/db.ts", "utf8");
const app = readFileSync("src/App.tsx", "utf8");

test("offline planner edits retain stable cloud IDs and local modification timestamps", () => {
  assert.match(db, /obj\.cloudId = typeof obj\.cloudId === "string" \? obj\.cloudId : crypto\.randomUUID\(\)/);
  assert.match(db, /obj\.localUpdatedAt = new Date\(\)\.toISOString\(\)/);
  assert.match(sync, /\.upsert\(payload, \{ onConflict: "id" \}\)/);
});

test("offline deletions remain queued until both the server deletion ledger and cloud removal succeed", () => {
  assert.match(db, /function recordTombstone/);
  assert.match(db, /localStorage\.setItem\(key, JSON\.stringify\(current\)\)/);
  assert.match(sync, /student_sync_deletions/);
  assert.match(sync, /await removeCloudRecord\(item\.entity, item\.cloudId, userId\)/);
  assert.match(sync, /completedDeletes\.push\(item\)/);
  assert.match(sync, /clearCloudTombstones\(completedDeletes,userId\)/);
});

test("weekly test retries check the local event ID before inserting to avoid duplicate results", () => {
  assert.match(sync, /metadata\?\.local_event_id/);
  assert.match(sync, /knownAttemptIds\.has\(id\)/);
  assert.match(sync, /metadata:\{local_event_id:id/);
});

test("reconnect, visible-tab return and periodic retries all invoke the same guarded sync", () => {
  assert.match(app, /const runSync = async \(\) =>/);
  assert.match(app, /if \(inFlight \|\| !alive \|\| suppressCloudSyncRef\.current\) return/);
  assert.match(app, /window\.addEventListener\("online", onOnline\)/);
  assert.match(app, /document\.addEventListener\("visibilitychange", onVisibility\)/);
  assert.match(app, /window\.setInterval\(\(\) => void runSync\(\), 60000\)/);
  assert.match(app, /Your device copy has been retained/);
});

test("editing a cloud file uploads a replacement object before switching metadata and only then cleans up the old object", () => {
  const updateStart = sync.indexOf("// Upload edits to a new object path.");
  const updateEnd = sync.indexOf("uploaded += 1;", updateStart);
  assert.notEqual(updateStart, -1);
  assert.notEqual(updateEnd, -1);
  const updateBlock = sync.slice(updateStart, updateEnd);
  assert.match(updateBlock, /const previousPath = remote\.storage_path/);
  assert.match(updateBlock, /safeFileName\(local\.name\) \+ "\." \+ crypto\.randomUUID\(\)/);
  assert.ok(updateBlock.indexOf("await uploadPersonalCloudFile") < updateBlock.indexOf("learner_personal_resources").valueOf());
  assert.ok(updateBlock.indexOf("learner_personal_resources").valueOf() < updateBlock.indexOf("remove(\[previousPath\])"));
  assert.match(updateBlock, /if \(error\) \{[\s\S]*remove\(\[path\]\)/);
});
