import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/MiaChat.tsx", "utf8");

test("SiSwati mode has translated welcome and learning-support copy", () => {
  assert.match(source, /createWelcome\(profile, subjects, siswatiMode\)/);
  assert.match(source, /const siswatiHelpCopy/);
  assert.match(source, /featuredHelpIds/);
  assert.match(source, /NginguMIΛ, umngani wakho wekufundza/);
  assert.match(source, /Sawubona/);
});

test("SiSwati mode translates visible timetable and flashcard instructions", () => {
  assert.match(source, /Hlola luhlelo lwetifundvo lolutfolakele/);
  assert.match(source, /Cindzetela likhadi kute ubone imphendvulo/);
  assert.match(source, /Cinisekisa uphindze ugcine luhlelo/);
  assert.match(source, /uMsombuluko/);
});

test("SiSwati mode translates file instructions and keeps the history rail language-aware", () => {
  assert.match(source, /Namatsisela sitfombe noma lifayela le-PDF/);
  assert.match(source, /Lamanye emathuluzi ekufundza/);
  assert.match(source, /Tindlela tekufundza teMIΛ/);
  assert.match(source, /Tincociswano letigcinwe kuMIΛ/);
  assert.doesNotMatch(source, /Vula imenyu yeMIΛ|Fihla imenyu yeMIΛ/);
});

test("rendered MIΛ accessibility labels and tooltips are language-aware", () => {
  const renderedUi = source.slice(source.indexOf("return <section"));
  assert.doesNotMatch(renderedUi, /aria-label="|title="/);
  assert.match(source, /Umsiti wekufundza weMIΛ/);
  assert.match(source, /Shintja sihloko sencociswano/);
});
