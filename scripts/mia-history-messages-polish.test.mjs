import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const chat = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const miaStyles = readFileSync(new URL("../src/components/MiaViewportPolish.css", import.meta.url), "utf8");
const messages = readFileSync(new URL("../src/components/StudentMessagesPage.tsx", import.meta.url), "utf8");
const messageStyles = readFileSync(new URL("../src/components/StudentMessagesPolish.css", import.meta.url), "utf8");

test("MIΛ history titles have a dedicated two-line clamp and never compete with row actions", () => {
  assert.match(chat, /className="mia-history-title"/);
  assert.match(chat, /className="mia-history-copy"/);
  assert.match(miaStyles, /\.mia-history-title[\s\S]*?-webkit-line-clamp:2/);
  assert.match(miaStyles, /overflow-wrap:anywhere/);
  assert.match(miaStyles, /\.mia-history-item-actions\{flex:0 0 auto/);
  assert.match(miaStyles, /@media\(max-width:760px\)/);
});

test("Student Messages uses a compact bounded workspace with independent scrolling", () => {
  assert.match(messages, /StudentMessagesPolish\.css/);
  assert.match(messageStyles, /height:min\(68vh,660px\)/);
  assert.match(messageStyles, /\.monitor-message-list[\s\S]*?min-height:0!important/);
  assert.match(messageStyles, /\.student-message-contact-list\{min-height:0!important;max-height:none!important/);
  assert.match(messageStyles, /@media\(max-width:680px\)/);
  assert.match(messageStyles, /prefers-reduced-motion:reduce/);
  assert.match(messageStyles, /student-peer-safety-note/);
});
