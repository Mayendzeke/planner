import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const assistant = read("../supabase/functions/mia-assistant/index.ts");
const provider = read("../supabase/functions/mia-assistant/provider.ts");
const builder = read("../src/components/PracticeRequestBuilder.tsx");
const chat = read("../src/components/MiaChat.tsx");
const studio = read("../src/components/LearningStudio.tsx");

test("legacy direct MIΛ test generation is disabled and redirects to the Assessment Centre", () => {
  assert.match(assistant, /body\.action === "generate_topic_test"/);
  assert.match(assistant, /return json\(410/);
  assert.match(assistant, /central assessment engine creates, saves, marks and tracks/);
  assert.doesNotMatch(assistant, /if \(action === "generate_topic_test"\)/);
  assert.doesNotMatch(assistant, /mia_topic_test/);
});

test("student practice requests use the central scheduler and retain saved status", () => {
  assert.match(builder, /functions\.invoke\("assessment-scheduler"/);
  assert.match(builder, /action:\s*"request_practice"/);
  assert.match(builder, /learner_practice_requests/);
  assert.match(builder, /exercise_assignment_id/);
});

test("MIΛ UI does not offer test or quiz generation", () => {
  assert.match(chat, /id: "practice", title: "Practice a topic"/);
  assert.match(chat, /Do not create a quiz or test inside this MIΛ chat/);
  assert.match(chat, /Study & Exams > Practice & exams/);
  assert.match(studio, /Create a saved assessment/);
  assert.doesNotMatch(studio, /Create five adaptive practice questions/);
});

test("MIΛ responses are no longer silently cut to 1,200 or 4,000 characters", () => {
  assert.ok(assistant.includes("up to 6,000 characters"));
  assert.ok(assistant.includes("result.reply = String(result.reply).trim()"));
  assert.ok(!assistant.includes("result.reply = String(result.reply).slice(0, 1200)"));
  assert.ok(!assistant.includes("reply.slice(0, 4000)"));
  assert.ok(!assistant.includes("clean.slice(0, 4000)"));
  assert.ok(assistant.includes('const sourceHeavyChat = action === "chat" && hasExtractedTextAttachment'));
  assert.ok(assistant.includes('maxTokens: action === "chat" ? (sourceHeavyChat ? 3600 : 2000) : 2400'));
});

test("MIΛ provider detects token-limited responses and tries the configured backup", () => {
  assert.ok(provider.includes('completion?.finish_reason === "length"'));
  assert.ok(provider.includes("automatic backup will be tried"));
  assert.ok(provider.includes("[GEMMA_MODEL, SECONDARY_MODEL]"));
});


test("MIΛ coaching uses adaptive explanations, worked reasoning and one check question at a time", () => {
  assert.match(assistant, /Use adaptive tutoring: answer directly/);
  assert.match(assistant, /show the important working and units/);
  assert.match(assistant, /Guide homework with hints and build on the learner's attempt/);
  assert.match(assistant, /at most one focused understanding question/);
  assert.match(assistant, /never turn chat into a formal assessment/);
  assert.match(assistant, /Do not append generic questions mechanically/);
});


test("MIΛ overlaps independent academic reads and post-generation persistence", () => {
  assert.match(assistant, /assignedResourcesResult, attemptsResult\] = await Promise\.all/);
  assert.match(assistant, /const attempts = attemptsResult\.data/);
  assert.match(assistant, /recordProviderEvent\(generationStartedAt, generated\)/);
  assert.match(assistant, /const \[memoryUpdated\] = await Promise\.all\(/);
  assert.match(assistant, /await Promise\.all\(\[[\s\S]*?admin\.from\("mia_messages"\)\.insert\(savedMessages\)[\s\S]*?admin\.from\("mia_conversations"\)/);
});
