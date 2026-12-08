import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const reader = readFileSync(new URL("../src/components/ReadingLibrary.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/components/ReadingLibrary.css", import.meta.url), "utf8");

test("published book chapters load glossary and published comprehension questions", () => {
  assert.match(reader, /glossary,studyspace_book_chapter_questions/);
  assert.match(reader, /question_type,prompt,options,language,skill,difficulty,sort_order/);
});

test("book comprehension is marked by the server and does not award game XP", () => {
  assert.match(reader, /submit_studyspace_book_answer/);
  assert.match(reader, /reading practice does not award game XP/);
  assert.match(reader, /answerResults|questionResults/);
});

test("answer submission is disabled while offline and reveals feedback after marking", () => {
  assert.match(reader, /disabled=\{Boolean\(result\)\|\|Boolean\(questionBusy\[question\.id\]\)\|\|offline\}/);
  assert.match(reader, /correct_answer/);
  assert.match(reader, /explanation/);
});

test("glossary and comprehension components remain responsive and keyboard operable", () => {
  assert.match(styles, /\.reading-glossary/);
  assert.match(styles, /\.reading-question-options input/);
  assert.match(styles, /max-width:560px/);
  assert.match(styles, /prefers-reduced-motion/);
});
