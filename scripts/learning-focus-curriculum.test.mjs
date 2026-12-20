import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mia = readFileSync("src/components/MiaChat.tsx", "utf8");
const learn = readFileSync("src/components/LearningStudio.tsx", "utf8");
const subjects = readFileSync("src/components/SubjectManager.tsx", "utf8");
const styles = readFileSync("src/styles.css", "utf8");

test("MIΛ Learn group has a real Practice a topic action", () => {
  assert.match(mia, /id: "practice", title: "Practice a topic"/);
  assert.match(mia, /featuredHelpIds = new Set\(\["topic", "homework", "practice", "revision", "materials", "plan"\]\)/);
  assert.match(mia, /practice: \{ title: "Tetayeta sihloko"/);
  assert.match(mia, /Study & Exams > Practice & exams/);
});

test("Learning Studio reflects and persists the latest selected study action", () => {
  assert.match(learn, /ACTION_STORAGE_KEY = "studyspace-learning-studio-action-v1"/);
  assert.match(learn, /readLastAction/);
  assert.match(learn, /LATEST STUDY ACTION/);
  assert.match(learn, /\{studyAction\}/);
  assert.match(learn, /Create flashcards/);
  assert.match(learn, /localStorage\.setItem\(studentStorageKey\(ACTION_STORAGE_KEY\), studyAction\)/);
  assert.match(learn, /const clearFocus = \(\) => \{/);
  assert.match(learn, /const changeSubject = \(nextId: number \| ""\) => \{/);
  assert.ok(learn.includes('setTopic("");'));
  assert.ok(learn.includes('setAnswerDraft("");'));
});
test("IGCSE subject selection uses verified syllabus codes and syncs codes to the cloud", () => {
  assert.match(subjects, /"Agriculture":"0600"/);
  assert.match(subjects, /"Biology":"0610"/);
  assert.match(subjects, /"English First Language":"0500"/);
  assert.match(subjects, /"English as a Second Language":"0510"/);
  assert.match(subjects, /"Geography":"0460"/);
  assert.match(subjects, /"History":"0470"/);
  assert.match(subjects, /"Information and Communication Technology":"0417"/);
  assert.match(subjects, /"Literature in English":"0475"/);
  assert.match(subjects, /"Mathematics":"0580"/);
  assert.match(subjects, /"Physics":"0625"/);
  assert.match(subjects, /subject_code:record\.code\|\|null/);
});

test("Learn focus and MIΛ practice styling use theme-aware contrast tokens", () => {
  assert.match(styles, /\.learning-studio-focus-chip/);
  assert.match(styles, /color:var\(--text\)/);
  assert.match(styles, /background:color-mix\(in srgb,var\(--brand-primary\)/);
  assert.match(styles, /\.mia-help-option-icon\.practice/);
});
