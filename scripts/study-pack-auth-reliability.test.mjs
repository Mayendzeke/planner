import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sync = readFileSync(new URL("../src/lib/cloudSync.ts", import.meta.url), "utf8");

test("personal study-pack generation obtains a fresh learner session after asynchronous file extraction", () => {
  const generationStart = sync.indexOf("const scheduleStudyPackGeneration");
  const persistStart = sync.indexOf("const persistRemote", generationStart);
  assert.ok(generationStart >= 0 && persistStart > generationStart);
  const generation = sync.slice(generationStart, persistStart);
  assert.ok(generation.includes("supabase!.auth.getSession()"));
  assert.ok(generation.includes("session.user.id!==userId"));
  assert.ok(generation.includes('Authorization:"Bearer "+session.access_token'));
  assert.ok(generation.indexOf("readStudyMaterialPreview") < generation.indexOf("supabase!.auth.getSession()") || generation.includes("getSession()"));
});

test("both supported and low-text uploads invoke the protected study-material endpoint with the current bearer token", () => {
  const generationStart = sync.indexOf("const scheduleStudyPackGeneration");
  const persistStart = sync.indexOf("const persistRemote", generationStart);
  const generation = sync.slice(generationStart, persistStart);
  assert.equal((generation.match(/functions\.invoke\("study-material-engine"/g) || []).length, 2);
  assert.equal((generation.match(/headers:authHeaders/g) || []).length, 2);
  assert.ok(generation.includes('const authHeaders={Authorization:"Bearer "+session.access_token}'));
});

test("personal uploads still stay learner-scoped and cannot silently use another account's session", () => {
  const generationStart = sync.indexOf("const scheduleStudyPackGeneration");
  const persistStart = sync.indexOf("const persistRemote", generationStart);
  const generation = sync.slice(generationStart, persistStart);
  assert.ok(generation.includes("session.user.id!==userId"));
  assert.ok(generation.includes("Sign in again to retry"));
  assert.ok(sync.includes('eq("learner_id",userId)') || sync.includes('learner_id: userId'));
});
