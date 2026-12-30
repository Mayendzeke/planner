import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/components/MiaExperienceRefresh.css", import.meta.url), "utf8");
const messages = readFileSync(new URL("../src/components/MiaMessageContent.tsx", import.meta.url), "utf8");
const layoutFinish = readFileSync(new URL("../src/components/MiaReadabilityFinish.css", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/student-navigation-unified.css", import.meta.url), "utf8");
const mobileNavigation = readFileSync(new URL("../src/student-navigation-polish.css", import.meta.url), "utf8");

test("MIΛ keeps study context and learning sources inside the conversation instead of a duplicated side panel", () => {
  assert.doesNotMatch(chat, /className="mia-study-panel"/);
  assert.match(chat, /message\.sources\.map\(\(source, index\)/);
  assert.match(chat, /className="mia-visual-flashcards"/);
  assert.match(chat, /learnerLevel, learnerGrade, learnerCurriculum/);
  assert.match(chat, /import MiaMessageContent from "\.\/MiaMessageContent"/);
  assert.match(chat, /<MiaMessageContent content=\{message\.content\}\/\s*>/);
  assert.match(messages, /mia-md-table-wrap/);
  assert.match(messages, /mia-flowchart-wrap/);
});

test("desktop MIΛ uses one history rail, a full-width chat and no reserved blank column", () => {
  assert.match(chat, /className="mia-history-toggle"/);
  assert.match(chat, /historyCollapsed/);
  assert.match(css, /grid-template-columns:270px minmax\(0,1fr\)!important/);
  assert.match(css, /mia-studio-shell\.mia-history-collapsed\{grid-template-columns:76px minmax\(0,1fr\)!important/);
  assert.match(css, /\.mia-chat-main\{[\s\S]*?grid-column:2!important/);
  assert.match(layoutFinish, /grid-template-columns:286px minmax\(0,1fr\)!important/);
  assert.match(layoutFinish, /\.mia-study-panel\{\s*display:none!important/);
  assert.match(layoutFinish, /\.mia-visual-flashcards\{\s*display:grid!important/);
  assert.doesNotMatch(layoutFinish, /minmax\(380px,1fr\)\s+240px/);
});

test("MIΛ learning cards and the learner sidebar identity remain readable on a laptop", () => {
  assert.match(layoutFinish, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
  assert.match(layoutFinish, /grid-template-columns:minmax\(0,1fr\)!important;[\s\S]*?grid-template-rows:42px auto!important/);
  assert.match(layoutFinish, /mia-help-option-arrow\{position:absolute!important/);
  assert.match(layoutFinish, /mia-help-option-copy strong\{[\s\S]*?font-size:12px!important/);
  assert.match(layoutFinish, /mia-help-option-copy small\{[\s\S]*?font-size:10px!important/);
  assert.match(navigation, /profile-card-main \{[\s\S]*?appearance: none !important/);
  assert.match(navigation, /profile-card-main \{[\s\S]*?background: transparent !important/);
  assert.match(mobileNavigation, /profile-student-number strong\{[\s\S]*?font-size:10px!important/);
});

test("mobile MIΛ starts with history tucked away and opens it as an accessible drawer", () => {
  assert.match(chat, /typeof window !== "undefined" && window\.matchMedia\("\(max-width:760px\)"\)\.matches/);
  assert.match(chat, /className="mia-history-scrim"/);
  assert.match(css, /\.mia-history-drawer\{[\s\S]*?position:fixed!important;inset:0 auto 0 0!important/);
  assert.match(css, /\.mia-studio-shell:not\(\.mia-history-collapsed\)>\.mia-history-drawer/);
  assert.match(css, /\.mia-history-scrim\{[\s\S]*?z-index:180!important/);
  assert.match(css, /@media\(max-width:420px\)/);
});

test("MIΛ retains the full learner toolkit and moves teaching style into the main header", () => {
  assert.match(chat, /mia-header-teaching-mode/);
  assert.match(chat, /className="mia-active-tools-panel"/);
  assert.match(chat, /additionalHelpIds\.has\(option\.id\)/);
  for (const feature of ["flashcards", "language", "writing", "coding", "exam-materials", "research"]) {
    assert.ok(chat.includes('"' + feature + '"') || chat.includes('id: "' + feature + '"'), "Expected supported tool " + feature);
  }
  assert.match(css, /\.mia-chat-main>\.mia-quick-actions/);
  assert.match(css, /\.mia-active-tools-panel/);
});

test("MIΛ composer remains docked below the only transcript scroller and adapts to small screens", () => {
  assert.match(css, /\.mia-chat-main>\.mia-messages\{[\s\S]*?flex:1 1 0!important/);
  assert.match(css, /\.mia-chat-main>\.mia-composer\{[\s\S]*?flex:0 0 auto!important/);
  assert.match(css, /\.mia-chat-main>\.mia-composer textarea/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /@media\(max-width:420px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});


test("mobile MIΛ history drawer is hidden in the DOM until the learner opens it", () => {
  assert.match(chat, /const hideMobileHistoryDrawer = !isFloating && historyCollapsed/);
  assert.match(chat, /id="mia-history-drawer"[^>]*hidden=\{hideMobileHistoryDrawer\}/);
  assert.match(css, /#mia-history-drawer\[hidden\]\{display:none!important\}/);
});


test("mobile MIΛ history drawer explicitly renders above legacy embedded display rules when opened", () => {
  assert.match(css, /@media\(max-width:760px\)\{[\s\S]*?#mia-history-drawer:not\(\[hidden\]\)\{[\s\S]*?display:flex!important;[\s\S]*?visibility:visible!important;[\s\S]*?pointer-events:auto!important;/);
});


test("opened mobile MIΛ history uses its own vertical scroll surface", () => {
  assert.match(css, /#mia-history-drawer:not\(\[hidden\]\) \.mia-history-list\{[\s\S]*?flex-direction:column!important;[\s\S]*?overflow-y:auto!important/);
  assert.match(css, /#mia-history-drawer:not\(\[hidden\]\) \.mia-history-item\{[\s\S]*?flex:0 0 auto!important;[\s\S]*?width:100%!important/);
});


test("mobile MIΛ resets the desktop fixed positioning and uses the available viewport width", () => {
  assert.match(css, /body \.app-shell\.app-shell-mia>main\.main-area\.main-area-mia\{[\s\S]*?position:relative!important;[\s\S]*?inset:auto!important;[\s\S]*?width:100vw!important;[\s\S]*?padding:0!important/);
  assert.match(css, /\.app-shell-mia \.mia-chat-main\{[\s\S]*?width:100%!important/);
});
