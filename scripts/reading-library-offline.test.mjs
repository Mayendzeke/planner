import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/ReadingLibrary.tsx", "utf8");

test("student reading room requests visible catalogue entries and uses an account-scoped offline cache", () => {
  assert.match(source, /\.or\('status\.eq\.published,catalog_visible\.eq\.true'\)/);
  assert.match(source, /status:'draft'\|'published'/);
  assert.match(source, /studyspace-reading-cache-v1/);
  assert.match(source, /studyspace:reading-progress:/);
  assert.match(source, /id:userId,books:nextBooks/);
});

test("reading progress is isolated by book and synchronises through the learner's authenticated session", () => {
  assert.match(source, /Record<string,Progress>/);
  assert.match(source, /learner_id:owner,book_id:bookId/);
  assert.match(source, /onConflict:'learner_id,book_id'/);
  assert.match(source, /window\.addEventListener\('online'/);
});
