import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const library = readFileSync("src/components/PastPaperLibrary.tsx", "utf8");
const libraryCss = readFileSync("src/components/PastPaperLibrary.css", "utf8");
const assessments = readFileSync("src/components/AssignedAssessments.tsx", "utf8");
const examsPage = readFileSync("src/components/StudyExamsPage.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");

test("past papers are grouped by the learner's selected subjects only", () => {
  assert.match(library, /PastPaperLibrary\(\{ subjects, curriculum = "", educationLevel = "" \}/);
  assert.match(library, /subjects\.map\(subject =>/);
  assert.match(library, /normalize\(paper\.subject_name\) === normalize\(subject\.name\)/);
  assert.match(examsPage, /<PastPaperLibrary subjects=\{subjects\} curriculum=\{curriculum\} educationLevel=\{educationLevel\} \/>/);
  assert.match(app, /StudyExamsPage subjects=\{subjects\} curriculum=\{profile\?\.curriculum \|\| ""\} educationLevel=\{profile\?\.level \|\| ""\}/);
  assert.match(library, /curriculumKey\.includes\(normalize\(source\.curriculum \|\| ""\)\)/);
  assert.match(library, /Cambridge IGCSE · Official subject papers/);
  assert.match(library, /schoolSources\.map\(source\s*=>/);
});

test("official historical sources and the original MIΛ Paper 5 are clearly separated", () => {
  assert.match(library, /MINIMUM_OFFICIAL_PAPERS = 4/);
  assert.match(library, /PAPER_FIVE_PREFIX = "Paper 5 - MIΛ original mock examination"/);
  assert.match(library, /Grade 7 · EPC/);
  assert.match(library, /Form 3 · Junior Certificate/);
  assert.match(library, /Form 5 · EGCSE/);
  assert.match(library, /UNESWA · Search by course code/);
  assert.match(library, /Paper 5 · MIΛ-generated original mock examination/);
  assert.match(library, /invoke\("request_practice"/);
  assert.match(library, /invoke\("process_practice_requests"/);
  assert.match(library, /learner_practice_requests/);
});

test("submitted past papers move to completed revision and retain the learner's answers", () => {
  assert.match(assessments, /past-paper-status-tabs/);
  assert.match(assessments, /Completed & revision/);
  assert.match(assessments, /student_assessment_activity/);
  assert.match(assessments, /paperStatus/);
  assert.match(assessments, /Review paper/);
  assert.match(assessments, /Resume paper/);
  assert.match(assessments, /reviewingAttempt\.answers/);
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
