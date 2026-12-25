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
  assert.match(chat, /text\.length === 0/);
  assert.match(chat, /node\.style\.height = "48px"/);
  assert.match(chat, /Math\.min\(Math\.max\(node\.scrollHeight, 48\), 168\)/);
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

test("MIΛ teaching approaches are selectable, allowlisted and saved across fresh chats", () => {
  assert.match(chat, /mia-teaching-mode-select/);
  assert.match(chat, /studyspace-mia-teaching-mode/);
  assert.match(chat, /learningMode: teachingMode/);
  for (const mode of ["adaptive", "step_by_step", "socratic", "visual", "revision"]) {
    assert.match(chat, new RegExp('value="' + mode + '"'));
  }
  const backend = readFileSync(new URL("../supabase/functions/mia-assistant/index.ts", import.meta.url), "utf8");
  assert.match(backend, /const requestedLearningMode = String\(body\.learningMode \?\? "adaptive"\)/);
  assert.match(backend, /SELECTED TEACHING MODE:/);
  assert.match(backend, /Do not generate a test, quiz, paper or scored assessment/);
  assert.match(backend, /one focused guiding question/);
});

test("MIΛ can render a safe flowchart as native SVG without an image API", () => {
  assert.match(renderer, /function parseFlowchart\(source: string\)/);
  assert.match(renderer, /createElement\("svg"/);
  assert.match(renderer, /createElement\("rect"/);
  assert.match(renderer, /createElement\("path"/);
  assert.match(renderer, /nodes\.size < 7/);
  assert.match(renderer, /edges\.length < 8/);
  assert.match(renderer, /language\.toLowerCase\(\) === "flowchart"/);
  assert.doesNotMatch(renderer, /dangerouslySetInnerHTML|innerHTML/);
  assert.match(styles, /\.mia-flowchart-wrap/);
  assert.match(styles, /\.mia-flowchart-caption/);
});

test("MIΛ voice tools progressively enhance speech without forcing unavailable voices", () => {
  assert.match(chat, /SpeechSynthesisUtterance/);
  assert.match(chat, /window\.speechSynthesis\.speak/);
  assert.match(chat, /\^ss\(\?:-\|\$\)/);
  assert.match(chat, /webkitSpeechRecognition/);
  assert.match(chat, /recognition\.onresult/);
  assert.match(chat, /recognition\.onerror/);
  assert.match(chat, /mia-speak-answer/);
  assert.match(chat, /mia-mic-button/);
  assert.match(chat, /Voice typing is not supported in this browser/);
  assert.match(styles, /\.mia-voice-notice/);
  assert.match(styles, /\.mia-mic-button\.is-listening/);
});

test("MIΛ document intelligence preserves a bounded extract and is transparent about omissions", () => {
  assert.match(chat, /uploaded\.textContent\.slice\(0, 20000\)/);
  assert.match(chat, /STUDYSPACE EXTRACTION NOTICE/);
  const backend = readFileSync(new URL("../supabase/functions/mia-assistant/index.ts", import.meta.url), "utf8");
  assert.match(backend, /hasExtractedTextAttachment \? 24000 : 3000/);
  assert.match(backend, /latestDocumentHistoryIndex/);
  assert.match(backend, /DOCUMENT INTEGRITY:/);
  assert.match(backend, /do not claim to have reviewed missing pages or the entire file/);
});


test("MIΛ source-based notes and flashcards prioritise attached material and separate extra context", () => {
  const chat = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
  const backend = readFileSync(new URL("../supabase/functions/mia-assistant/index.ts", import.meta.url), "utf8");
  assert.match(chat, /attached or pasted lesson notes as the primary source/);
  assert.match(chat, /From your notes/);
  assert.match(chat, /Related context/);
  assert.match(backend, /SOURCE-FIRST GENERATION:/);
  assert.match(backend, /supplied material as the primary source/);
  assert.match(backend, /Never claim a source supports a detail it does not contain/);
  assert.ok(chat.includes("pdfjs.getDocument"));
  assert.ok(chat.includes("extractOfficeText(buffer, extension)"));
  assert.match(chat, /STUDYSPACE EXTRACTION NOTICE/);
});

test("MIΛ allows a larger complete answer when uploaded lesson notes are included", () => {
  const backend = readFileSync(new URL("../supabase/functions/mia-assistant/index.ts", import.meta.url), "utf8");
  assert.match(backend, /sourceHeavyChat = action === "chat" && hasExtractedTextAttachment/);
  assert.match(backend, /sourceHeavyChat \? 3600 : 2000/);
});
