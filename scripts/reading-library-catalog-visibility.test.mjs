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

test("readable draft catalogue entries open as previews while incomplete manuscripts remain unavailable", () => {
  assert.match(reader, /const isReadableBook=\(book:Book\)=>book\.studyspace_book_chapters\.length>0&&book\.studyspace_book_chapters\.every\(chapter=>Boolean\(chapter\.body\?\.trim\(\)\)\)/);
  assert.match(reader, /className="reading-card-open" onClick=\{\(\)=>setSelectedBook\(book\)\}/);
  assert.match(reader, /disabled=\{!isReadableBook\(detailBook!\)\}/);\n  assert.match(reader, /!isReadableBook\(detailBook!\)\?'Chapters unavailable'/);\n  assert.match(reader, /detailBook!\.status==='draft'\?'Read preview'/);
  assert.match(reader, /Preview edition/);
  assert.match(reader, /Coming soon/);
});

test("chapter and question policies remain separate from catalogue visibility", () => {
  assert.match(migration, /Draft books expose metadata only/);
  assert.doesNotMatch(migration, /studyspace_book_chapters.*create policy/is);
  assert.match(styles, /\.reading-book-card:disabled/);
});

test("every catalogue card opens book details even when its manuscript is not yet readable", () => {
  assert.match(reader, /className="reading-card-open" onClick=\{\(\)=>setSelectedBook\(book\)\}/);
  assert.doesNotMatch(reader, /className="reading-card-open" disabled=/);
  assert.match(reader, /disabled=\{!isReadableBook\(detailBook!\)\}/);
});
