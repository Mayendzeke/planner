import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const reader = readFileSync(new URL("../src/components/ReadingLibrary.tsx", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261211200000_reading_room_catalog_visibility.sql", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/components/ReadingLibrary.css", import.meta.url), "utf8");

test("learner catalogue loads explicitly visible books without publishing their manuscripts", () => {
  assert.match(reader, /status:'draft'\|'published'/);
  assert.match(reader, /catalog_visible:boolean/);
  assert.match(reader, /\.or\('status\.eq\.published,catalog_visible\.eq\.true'\)/);
  assert.match(migration, /add column if not exists catalog_visible boolean not null default false/);
  assert.match(migration, /create policy studyspace_books_learner_read_catalog/);
});

test("draft catalogue entries are visible but cannot be opened as readable books", () => {
  assert.match(reader, /disabled=\{book\.status!=='published'\}/);
  assert.match(reader, /book\.status==='published'\?/);
  assert.match(reader, /Coming soon/);
});

test("chapter and question policies remain separate from catalogue visibility", () => {
  assert.match(migration, /Draft books expose metadata only/);
  assert.doesNotMatch(migration, /studyspace_book_chapters.*create policy/is);
  assert.match(styles, /\.reading-book-card:disabled/);
});
