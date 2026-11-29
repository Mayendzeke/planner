import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const library = readFileSync("src/components/PastPaperLibrary.tsx", "utf8");
const libraryCss = readFileSync("src/components/PastPaperLibrary.css", "utf8");
const assessments = readFileSync("src/components/AssignedAssessments.tsx", "utf8");
const examsPage = readFileSync("src/components/StudyExamsPage.tsx", "utf8");

test("past papers are grouped by the learner's selected subjects only", () => {
  assert.match(library, /PastPaperLibrary\(\{ subjects \}: \{ subjects: Subject\[\] \}\)/);
  assert.match(library, /subjects\.map\(subject =>/);
  assert.match(library, /normalize\(paper\.subject_name\) === normalize\(subject\.name\)/);
  assert.match(examsPage, /<PastPaperLibrary subjects=\{subjects\} \/>/);
});

test("official paper minimum is four and generated papers are not mislabelled", () => {
  assert.match(library, /MINIMUM_OFFICIAL_PAPERS = 4/);
  assert.match(library, /authentic, rights-cleared past examination papers/);
  assert.match(library, /MIΛ-generated practice tests/);
  assert.match(library, /These are generated revision assessments, not historical examination papers/);
});

test("students can answer official past papers and generated practice inside Study Space", () => {
  assert.match(library, /assignmentType="past_paper"/);
  assert.match(library, /assignmentType="practice"/);
  assert.match(library, /subjectFilter=\{active\.subject\.name\}/);
  assert.match(library, /MIΛ-generated practice tests/);
  assert.match(assessments, /"past_paper"/);
  assert.match(assessments, /<textarea rows=\{isShortAnswer\?4:2\}/);
  assert.match(assessments, /submit-exercise-attempt/);
});

test("past paper screens use theme tokens instead of fixed light surfaces", () => {
  assert.match(libraryCss, /background:var\(--panel\)/);
  assert.match(libraryCss, /color:var\(--text\)/);
  assert.match(libraryCss, /color:var\(--muted\)/);
  assert.doesNotMatch(libraryCss, /background:\s*rgba\(255,\s*255,\s*255/);
});
