import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ui = readFileSync(new URL("../src/components/ReadingLibrary.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/components/ReadingLibrary.css", import.meta.url), "utf8");

test("published chapters load learner-safe glossaries and comprehension prompts", () => {
  assert.match(ui, /studyspace_book_chapter_questions\(id,chapter_id,question_type,prompt,options,language,skill,difficulty,sort_order,status\)/);
  assert.match(ui, /studyspace_book_chapters\([^)]*glossary/);
  assert.match(ui, /currentChapter\?\.glossary/);
  assert.match(ui, /English comprehension/);
  assert.match(ui, /siSwati revision/);
  assert.doesNotMatch(ui, /studyspace_book_question_answer_keys|answer_key/);
});

test("answers are marked through the server RPC and feedback is returned only after submission", () => {
  assert.match(ui, /submit_studyspace_book_answer/);
  assert.match(ui, /p_question_id:question\.id,p_answer:answer/);
  assert.match(ui, /row\.is_correct/);
  assert.match(ui, /row\.correct_answer/);
  assert.match(ui, /row\.explanation/);
  assert.match(ui, /row\.attempt_number/);
});

test("offline learners can read cached material but cannot submit answers", () => {
  assert.match(ui, /!navigator\.onLine/);
  assert.match(ui, /disabled=\{!!submitting\[question\.id\]\|\|!selected\.trim\(\)\|\|offline\}/);
  assert.match(ui, /Connect to submit answers/);
});

test("comprehension controls have visible focus and clear semantic feedback", () => {
  assert.match(css, /reading-question-option:focus-visible/);
  assert.match(css, /reading-question-feedback\.correct/);
  assert.match(css, /reading-question-feedback\.incorrect/);
  assert.match(css, /background:#5D45C8;color:#F4F0EC/);
});
