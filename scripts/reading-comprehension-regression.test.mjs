import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ui=readFileSync("src/components/ReadingLibrary.tsx","utf8");
const css=readFileSync("src/components/ReadingLibrary.css","utf8");

test("published learner reading data contains prompts and glossary only, never private answer keys",()=>{
  assert.match(ui,/studyspace_book_chapter_questions\(id,question_type,prompt,options,language,skill,difficulty,sort_order\)/);
  assert.match(ui,/studyspace_book_chapters\([^)]*glossary/);
  assert.doesNotMatch(ui,/studyspace_book_question_answer_keys|answer_key/);
});

test("comprehension answers are submitted to the server and feedback comes from the secure RPC",()=>{
  assert.match(ui,/submit_studyspace_book_answer/);
  assert.match(ui,/p_question_id:question\.id,p_answer:answer/);
  assert.match(ui,/row\.is_correct/);
  assert.match(ui,/row\.correct_answer/);
  assert.match(ui,/row\.explanation/);
  assert.match(ui,/row\.attempt_number/);
});

test("offline learners can continue reading but cannot submit comprehension answers",()=>{
  assert.match(ui,/!navigator\.onLine/);
  assert.match(ui,/disabled=\{Boolean\(result\)\|\|Boolean\(questionBusy\[question\.id\]\)\|\|offline\}/);
  assert.match(ui,/Connect to the internet to submit and mark this comprehension activity/);
});

test("comprehension practice is separate from the game XP economy",()=>{
  assert.match(ui,/reading practice does not award game XP/);
});

test("reading comprehension controls have explicit feedback and focus states",()=>{
  assert.match(css,/reading-question-card/);
  assert.match(css,/reading-answer-feedback/);
  assert.match(css,/reading-answer-correct/);
  assert.match(css,/reading-answer-incorrect/);
  assert.match(css,/focus-visible/);
});
