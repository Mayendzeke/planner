import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mia = readFileSync("src/components/MiaChat.tsx", "utf8");
const styles = readFileSync("src/components/MiaFullscreen.css", "utf8");
const embedded = readFileSync("src/components/MiaEmbedded.css", "utf8");
const viewport = readFileSync("src/components/MiaViewportPolish.css", "utf8");

test("the MIΛ landing screen gives the learner a personalised, non-duplicated welcome", () => {
  assert.match(mia, /const welcomeText = createWelcome\(profile, subjects, siswatiMode\);/);
  assert.match(mia, /const learnerName =/);
  assert.match(mia, /Good to see you,/);
  assert.match(mia, /mia-start-hero/);
  assert.match(mia, /\{welcomeText\}/);
  assert.match(mia, /!restoring && messages\.length === 0/);
  assert.doesNotMatch(mia, /mia-welcome-toast|mia-learning-only-notice|dismissWelcome/);
  assert.doesNotMatch(mia, /setMessages\(\[createWelcome/);
  assert.match(mia, /I’m MIΛ, your personal learning companion/);
  assert.doesNotMatch(mia, /Hello.*I’m MIΛ/);
});

test("the MIΛ home screen prioritises six common study journeys and tucks specialist tools away", () => {
  assert.match(mia, /featuredHelpIds = new Set\(\["topic", "homework", "practice", "revision", "materials", "plan"\]\)/);
  assert.match(mia, /additionalHelpIds = new Set/);
  assert.match(mia, /mia-featured-grid/);
  assert.match(mia, /mia-more-tools-toggle/);
  assert.match(mia, /aria-expanded=\{moreToolsOpen\}/);
  assert.match(mia, /mia-more-tools-panel/);
  for (const action of [
    "Understand a topic", "Homework help", "Practice a topic", "Exam revision",
    "My study materials", "Plan my study week", "Find my weak areas",
    "Past papers & mark schemes", "Summarise my notes", "Research & references",
    "Create flashcards", "Make revision notes", "Language practice",
    "Improve my writing", "Coding & ICT help"
  ]) {
    assert.ok(mia.includes(action), "Missing MIΛ learning tool: " + action);
  }
  assert.match(mia, /sendMessage\(option\.prompt\)/);
});

test("the conversation view keeps only a small set of relevant follow-up actions", () => {
  assert.match(mia, /messages\.length > 0 && <nav className="mia-quick-actions"/);
  assert.match(mia, /KEEP LEARNING/);
  assert.match(mia, /\["topic", "revision", "summary", "flashcards"\]/);
  assert.doesNotMatch(mia, /helpOptionGroups|siswatiGroupCopy/);
});

test("MIΛ workspace styling has a considered responsive hierarchy", () => {
  for (const selector of [
    ".mia-start-hero", ".mia-start-section-heading", ".mia-featured-option",
    ".mia-more-tools-toggle", ".mia-more-tools-panel", ".mia-header-context",
    ".mia-history-caption", ".mia-composer"
  ]) assert.ok(styles.includes(selector), "Missing MIΛ design treatment: " + selector);
  assert.match(styles, /@media\(max-width:760px\)/);
  assert.match(styles, /@media\(max-width:420px\)/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});

test("the composer makes its keyboard behaviour and personal-data reminder clear", () => {
  assert.match(mia, /Study-focused support · Never share personal details/);
  assert.match(mia, /Enter to send · Shift \+ Enter for a new line/);
  const renderer = readFileSync("src/components/MiaMessageContent.tsx", "utf8");
  const conversationStyles = readFileSync("src/components/MiaViewportPolish.css", "utf8");
  assert.match(mia, /<MiaMessageContent content=\{message\.content\}\s*\/>/);
  assert.match(conversationStyles, /\.mia-message-content/);
  assert.match(conversationStyles, /\.mia-copy-answer/);
  assert.match(conversationStyles, /\.mia-message-header/);
  assert.match(renderer, /mia-code-block/);
  assert.match(renderer, /mia-md-table-wrap/);

});

test("the student chat client does not display an artificial rolling daily allowance", () => {
  assert.doesNotMatch(mia, /remainingDailyRequests|usage_status|requests remaining|rolling 24-hour limit/);
});

test("student-facing MIΛ does not reveal AI providers or model names", () => {
  const provider = readFileSync("supabase/functions/mia-assistant/provider.ts", "utf8");
  assert.doesNotMatch(mia, /\b(?:Gemma|Qwen|Gemini)\b|Cloudflare Workers AI|Google Gemini API/i);
  assert.match(provider, /MIΛ’s primary learning model was temporarily unavailable/);
  assert.doesNotMatch(provider, /Gemma 4 was unavailable|Qwen 3\.8 completed it as the secondary/);
});

test("MIΛ starts fresh and uses the full viewport with transcript-only vertical scrolling", () => {
  assert.match(mia, /prepareFreshChat/);
  assert.match(mia, /transcriptResetToken/);
  assert.match(mia, /setTranscriptResetToken\(value => value \+ 1\)/);
  assert.match(mia, /scrollRef\.current\?\.scrollTo\(\{ top: 0, behavior: "auto" \}\)/);
  assert.doesNotMatch(mia, /navigationOpenLocal|mia-navigation-menu|mia-sidebar-collapse/);
  assert.match(viewport, /height:100dvh!important/);
  assert.match(viewport, /grid-template-columns:270px minmax\(0,1fr\)!important/);
  assert.match(viewport, /grid-template-rows:66px minmax\(0,1fr\)!important/);
  assert.match(viewport, /overflow-y:auto!important/);
  assert.match(viewport, /font-size:14px!important/);
  assert.match(viewport, /border-radius:22px!important/);
  assert.match(viewport, /\.page-footer/);
  assert.match(viewport, /display:none!important/);
  assert.doesNotMatch(viewport, /height:760px/);
});
