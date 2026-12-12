import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const viewer = readFileSync("src/components/PowerPointDocumentViewer.tsx", "utf8");
const library = readFileSync("src/components/StudentLibrary.tsx", "utf8");

test("PowerPoint reading position is restored per signed-in learner and resource", () => {
  assert.match(viewer, /supabase\.auth\.getSession\(\)/);
  assert.match(viewer, /studyspace:ppt-slide:/);
  assert.match(viewer, /\(learnerId \|\| "guest"\) \+ ":" \+ resourceKey/);
  assert.match(viewer, /initialSlide=\{readingPosition\.initialSlide\}/);
  assert.match(viewer, /onSlideChange=\{saveSlide\}/);
  assert.match(viewer, /localStorage\.setItem\(readingPosition\.storageKey, String\(index\)\)/);
  assert.match(viewer, /Number\.isSafeInteger\(value\) && value >= 0/);
});

test("PowerPoint resume waits for the learner identity before mounting the viewer", () => {
  assert.match(viewer, /!readingPosition \?/);
  assert.match(viewer, /setReadingPosition\(\{ storageKey, initialSlide: readSavedSlide\(storageKey\) \}\)/);
  assert.match(library, /PowerPointDocumentViewer[^\n]+resourceKey=\{viewing\.cloudId \? String\(viewing\.cloudId\) : "personal:"\+viewing\.name\+":"\+viewing\.createdAt\}/);
});
