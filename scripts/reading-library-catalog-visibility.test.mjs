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

test("only complete full-length manuscripts can open; incomplete manuscripts remain coming soon", () => {
  assert.match(reader, /const MIN_CHAPTERS=10/);\n  assert.match(reader, /const MIN_WORDS_PER_CHAPTER=3000/);\n  assert.match(reader, /const MIN_BOOK_WORDS=30000/);\n  assert.match(reader, /chapters\.length>=MIN_CHAPTERS&&chapters\.every\(chapter=>Boolean\(chapter\.body\?\.trim\(\)\)&&Number\(chapter\.word_count\)>=MIN_WORDS_PER_CHAPTER\)/);\n  assert.match(reader, /chapters\.reduce\(\(total,chapter\)=>total\+Number\(chapter\.word_count\|\|0\),0\)>=MIN_BOOK_WORDS/);
  assert.match(reader, /className="reading-card-open" onClick=\{\(\)=>\{if\(isReadableBook\(book\)\)openBook\(book\);else setSelectedBook\(book\)\}\}/);
  assert.match(reader, /className="reading-card-cta"\>\{isReadableBook\(book\)\?"Tap to read":"View book details"\}/);
  assert.match(reader, /disabled=\{!isReadableBook\(detailBook!\)\}/);
  assert.match(reader, /!isReadableBook\(detailBook!\)\?'Coming soon'/);
  assert.match(reader, /detailBook!\.status==='draft'\?'Read preview'/);
  assert.match(reader, /Preview edition/);
  assert.match(reader, /The next chapter is coming soon/);
  assert.match(reader, /Coming soon/);
});

test("chapter and question policies remain separate from catalogue visibility", () => {
  assert.match(migration, /Draft books expose metadata only/);
  assert.doesNotMatch(migration, /studyspace_book_chapters.*create policy/is);
  assert.match(styles, /\.reading-book-card:disabled/);
});

test("every catalogue card opens book details even when its manuscript is not yet readable", () => {
  assert.match(reader, /className="reading-card-open" onClick=\{\(\)=>\{if\(isReadableBook\(book\)\)openBook\(book\);else setSelectedBook\(book\)\}\}/);
  assert.match(reader, /className="reading-card-cta"\>\{isReadableBook\(book\)\?"Tap to read":"View book details"\}/);
  assert.doesNotMatch(reader, /className="reading-card-open" disabled=/);
  assert.match(reader, /disabled=\{!isReadableBook\(detailBook!\)\}/);
});

test("four editorial covers use live book slugs, GitHub Pages base paths and accessible 2:3 images", () => {
  for (const slug of ["nala-and-the-wind-map", "the-lantern-ledger", "the-river-remembers", "tiko-and-the-rain-drum", "the-clockmakers-last-secret", "the-girl-who-borrowed-the-stars", "the-last-team-on-the-field", "the-map-beneath-the-mountain", "the-ninth-bell"]) {
    assert.ok(reader.includes("'" + slug + "':`" + "${import.meta.env.BASE_URL}covers/" + slug + ".svg`"), "Missing cover mapping for " + slug);
  }
  assert.match(reader, /function BookCover\([\s\S]*?className='reading-cover-image'/);
  assert.ok(reader.includes('className="reading-detail-cover-image"'));
  assert.match(reader, /alt=\{book\.title\+' book cover'\}/);
  assert.match(reader, /<BookCover book=\{detailBook!\} className="reading-detail-cover-image"\/>/);
  assert.match(styles, /reading-cover-image[\s\S]*?aspect-ratio: 2 \/ 3/);
});
