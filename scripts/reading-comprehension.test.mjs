import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const reader = readFileSync("src/components/ReadingLibrary.tsx", "utf8");
const quiz = readFileSync("src/components/ReadingComprehensionQuiz.tsx", "utf8");

test("Student reader loads and caches chapter vocabulary with the manuscript", () => {
  assert.match(reader, /body,word_count,glossary/);
  assert.match(reader, /reading-glossary/);
  assert.match(reader, /item\.term/);
  assert.match(reader, /item\.translation/);
});

test("Student comprehension loads only published prompts and never requests answer keys", () => {
  assert.match(quiz, /studyspace_book_chapter_questions/);
  assert.match(quiz, /eq\('status', 'published'\)/);
  assert.match(quiz, /select\('id,question_type,prompt,options,language,skill,difficulty,sort_order'\)/);
  assert.doesNotMatch(quiz, /answer_key/);
});

test("answers are marked by the secure server RPC, not browser-side comparison", () => {
  assert.match(quiz, /submit_studyspace_book_answer/);
  assert.doesNotMatch(quiz, /correct_answer\s*===|answer_key\s*===|isCorrect\s*=/);
  assert.match(quiz, /result\.explanation/);
});

test("comprehension works with multiple choice, short answer, true/false, fill blank and matching", () => {
  for (const type of ["multiple_choice", "short_answer", "true_false", "fill_blank", "matching"]) {
    assert.ok(quiz.includes(type), "missing " + type);
  }
});

test("offline reading remains available while online answer submission is disabled", () => {
  assert.match(reader, /Offline reading mode/);
  assert.match(quiz, /navigator\.onLine/);
  assert.match(quiz, /Connect to the internet/);
  assert.match(quiz, /disabled=\{!online/);
});
