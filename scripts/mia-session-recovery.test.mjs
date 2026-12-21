import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/MiaChat.tsx", "utf8");

test("student MIΛ refreshes and retries once after an authentication 401", () => {
  assert.match(source, /firstStatus !== 401/);
  assert.match(source, /refreshSession\(\)/);
  assert.match(source, /return invoke\(refreshed\.data\.session\.access_token\)/);
});

test("student MIΛ starts fresh and opens saved chats only when selected from history", () => {
  const start = source.indexOf("async function prepareFreshChat()");
  const end = source.indexOf("const handleTranscriptScroll", start);
  assert.ok(start >= 0 && end > start, "MIΛ fresh-chat entry routine should be present.");
  const entry = source.slice(start, end);
  assert.match(entry, /getUser\(session\.access_token\)/);
  assert.match(entry, /setConversationId\(null\)/);
  assert.match(entry, /setMessages\(\[\]\)/);
  assert.doesNotMatch(entry, /from\("mia_conversations"\)|from\("mia_messages"\)/);
  assert.match(source, /async function refreshConversationHistory\(\)/);
  assert.match(source, /async function openSavedConversation\(id: string\)/);
  assert.match(source, /\.eq\("learner_id", userData\.user\.id\)/);
  assert.match(source, /setConversationId\(id\); setMessages\(restored/);
  assert.match(source, /function newChat\(\)/);
});

test("student MIΛ provides a visible loading state and recoverable history warning", () => {
  assert.match(source, /Preparing a new chat/);
  assert.match(source, /MIΛ could not verify your sign-in/);
  assert.match(source, /setRestoreAttempt\(value => value \+ 1\)/);
  assert.match(source, /!restoring && messages\.length === 0/);
});

test("student MIΛ exposes source-grounded notes summaries and past-paper support", () => {
  assert.match(source, /id: "summary", title: "Summarise my notes"/);
  assert.match(source, /id: "exam-materials", title: "Past papers & mark schemes"/);
  assert.match(source, /Never invent an official paper, question, marking scheme or citation/);
  assert.match(source, /Do not claim to have read a file unless its contents are actually available/);
});
