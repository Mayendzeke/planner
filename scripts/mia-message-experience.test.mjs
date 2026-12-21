import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../src/components/MiaMessageContent.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/components/MiaViewportPolish.css", import.meta.url), "utf8");

test("MIΛ assistant replies use a safe structured Markdown renderer", () => {
  assert.match(chat, /<MiaMessageContent content=\{message\.content\}\s*\/>/);
  for (const marker of ["mia-md-heading", "mia-md-paragraph", "mia-md-list", "mia-md-quote", "mia-code-block", "mia-md-table-wrap", "mia-inline-code"]) {
    assert.ok(renderer.includes(marker), "Missing structured message element: " + marker);
  }
  assert.doesNotMatch(renderer, /dangerouslySetInnerHTML|insertAdjacentHTML|DOMParser/);
  assert.match(renderer, /parsed\.protocol === "https:" \|\| parsed\.protocol === "http:"/);
  assert.match(renderer, /rel: "noopener noreferrer"/);
});

test("MIΛ messages distinguish learner and assistant turns and support answer copying", () => {
  assert.match(chat, /mia-message-header/);
  assert.match(chat, /message\.role === "assistant" \? "MIΛ"/);
  assert.match(chat, /async function copyAssistantReply\(message: ChatMessage\)/);
  assert.match(chat, /navigator\.clipboard\?\.writeText/);
  assert.match(chat, /mia-copy-answer/);
  assert.match(chat, /aria-live="polite"/);
});

test("MIΛ has a live thinking state and an auto-growing multi-line composer", () => {
  assert.match(chat, /mia-thinking-dots/);
  assert.match(chat, /aria-live="polite"/);
  assert.match(chat, /node\.style\.height = "auto"/);
  assert.match(chat, /Math\.min\(node\.scrollHeight, 168\)/);
  assert.match(chat, /event\.key==="Enter"&&!event\.shiftKey/);
  assert.match(chat, /maxLength=\{3000\}/);
});

test("MIΛ Markdown blocks remain readable, responsive and independently scrollable", () => {
  for (const selector of [".mia-message-content", ".mia-code-block", ".mia-code-toolbar", ".mia-md-table-wrap", ".mia-message-actions", ".mia-thinking-dots"]) {
    assert.ok(styles.includes(selector), "Missing MIΛ conversation styling: " + selector);
  }
  assert.match(styles, /\.mia-code-block pre\{[\s\S]*?overflow-x:auto!important/);
  assert.match(styles, /\.mia-md-table-wrap\{[\s\S]*?overflow-x:auto!important/);
  assert.match(styles, /@media\(max-width:760px\)/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
});


test("MIΛ offers three contextual next steps only after the latest assistant answer", () => {
  assert.match(chat, /miaGuidedFollowUps/);
  assert.match(chat, /Explain more simply/);
  assert.match(chat, /Show a worked example/);
  assert.match(chat, /Check my understanding/);
  assert.match(chat, /messages\[messages\.length - 1\]\?\.id === message\.id/);
  assert.match(chat, /onClick=\{\(\) => \{ void sendMessage\(option\.prompt\); \}\}/);
  assert.match(chat, /siswatiGuidedFollowUpTitles/);
  assert.match(styles, /\.mia-guided-followups/);
  assert.match(styles, /\.mia-guided-followup:focus-visible/);
  assert.match(styles, /@media\(max-width:420px\)/);
  assert.match(chat, /This is one conversational learning check, not a quiz or formal assessment/);
});

test("MIΛ keeps the tutor flow conversational rather than presenting formal quizzes in chat", () => {
  assert.match(chat, /Ask me one short, age-appropriate question/);
  assert.match(chat, /Wait for my attempt before revealing the answer/);
  assert.match(chat, /not a quiz or formal assessment/);
});
