import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const viewer = readFileSync("src/components/PowerPointDocumentViewer.tsx", "utf8");
const library = readFileSync("src/components/StudentLibrary.tsx", "utf8");

test("PowerPoint reading position is restored per signed-in learner and resource", () => {
  assert.match(viewer, /supabase\.auth\.getSession\(\)/);
  assert.match(viewer, /studyspace:ppt-slide:/);
  assert.match(viewer, /\(learnerId \|\| "guest"\) \+ ":" \+ resourceKey/);
  assert.match(viewer, /initialSlide=\{activeReadingPosition\.initialSlide\}/);
  assert.match(viewer, /onSlideChange=\{saveSlide\}/);
  assert.match(viewer, /localStorage\.setItem\(readingPosition\.storageKey, String\(index\)\)/);
  assert.match(viewer, /Number\.isSafeInteger\(value\) && value >= 0/);
});

test("PowerPoint resume waits for the learner and matching resource before mounting", () => {
  assert.ok(viewer.includes('activeArchiveState?.status === "checking"'));
  assert.ok(viewer.includes('activeArchiveState?.status === "error"'));
  assert.ok(viewer.includes('!activeReadingPosition || activeArchiveState?.status !== "ready" ?'));
  assert.match(viewer, /setArchiveState\(result\.ok/);
  assert.match(viewer, /inspectOfficePreviewFile\(file, "powerpoint"\)/);
  assert.match(viewer, /setReadingPosition\(\{ resourceKey, storageKey, initialSlide: readSavedSlide\(storageKey\) \}\)/);
  assert.match(library, /extension === "\.pptx" \|\| extension === "\.ppt"/);
});

test("PowerPoint compatibility warnings are captured without exposing developer diagnostics", () => {
  assert.doesNotMatch(viewer, /showDiagnostics/);
  assert.match(viewer, /onWarning=\{\(warning\) =>/);
  assert.match(viewer, /Presentation compatibility notes/);
  assert.match(viewer, /Retry preview/);
});
