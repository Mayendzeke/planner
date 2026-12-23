import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/components/MiaViewportPolish.css", import.meta.url), "utf8");
const embedded = readFileSync(new URL("../src/components/MiaEmbedded.css", import.meta.url), "utf8");

test("MIΛ study panel uses the learner's real flashcards, profile and assigned material sources", () => {
  assert.match(chat, /className="mia-study-panel"/);
  assert.match(chat, /<\/div>\s*\{!isFloating && <aside className="mia-study-panel"/);
  assert.match(chat, /studyPanelMaterials = \[\.\.\.messages\]\.reverse\(\)/);
  assert.match(chat, /source\.kind === "studyspace_material"/);
  assert.match(chat, /href=\{source\.uri\}/);
  assert.match(chat, /flashcards\[flashcardIndex\]\.front/);
  assert.match(chat, /flashcards\[flashcardIndex\]\.back/);
  assert.match(chat, /learnerGrade \|\| learnerLevel/);
});

test("wide desktop uses three columns and keeps the chat centre usable", () => {
  assert.match(css, /@media\(min-width:1280px\)/);
  assert.match(css, /grid-template-columns:270px minmax\(380px,1fr\) 240px/);
  assert.match(css, /\.mia-study-panel\{\s*display:flex!important;grid-column:3!important;grid-row:2\/6!important;/);
  assert.match(css, /\.mia-chat-main\{\s*grid-column:2!important;grid-row:2!important;min-width:0!important;/);
  assert.doesNotMatch(css, /app-shell-sidebar-collapsed > \.main-area\.main-area-mia > \.page-content > \.mia-studio-shell\{\s*grid-template-columns:76px/);
});

test("study panel stays hidden on tablets and phones", () => {
  assert.match(css, /@media\(max-width:1279px\)[\s\S]*?\.mia-study-panel\{display:none!important\}/);
  assert.match(css, /@media\(max-width:760px\)[\s\S]*?\.mia-study-panel\{display:none!important\}/);
});

test("collapsing the Student sidebar keeps an accessible profile destination visible", () => {
  assert.match(embedded, /\.app-shell-mia\.app-shell-sidebar-collapsed[^\n]*\.profile-card,/);
  assert.match(css, /app-shell-mia\.app-shell-sidebar-collapsed > \.sidebar \.sidebar-bottom \.profile-card\{\s*display:flex!important/);
  assert.match(css, /sidebar-bottom \.profile-card-main \.profile-copy/);
  assert.match(css, /sidebar-bottom \.profile-card-id-copy/);
});
