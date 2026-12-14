import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [styles, reading, games, gamification, readerComponent] = await Promise.all([
  readFile(new URL("../src/styles.css", import.meta.url), "utf8"),
  readFile(new URL("../src/components/ReadingLibrary.css", import.meta.url), "utf8"),
  readFile(new URL("../src/components/StudentGamesPage.css", import.meta.url), "utf8"),
  readFile(new URL("../src/components/StudentGamificationPage.css", import.meta.url), "utf8"),
  readFile(new URL("../src/components/ReadingLibrary.tsx", import.meta.url), "utf8"),
]);

function luminance(hex) {
  const values = hex.match(/[a-f0-9]{2}/gi).map(value => parseInt(value, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}
function contrast(foreground, background) {
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("Reading Room library surfaces bind foregrounds and surfaces to app light/dark tokens", () => {
  assert.match(styles, /:root\[data-theme="light"\]/);
  assert.match(styles, /--text:#edf3ff/);
  assert.match(styles, /--text:#0A1931/);
  for (const token of ["--reading-surface:var(--panel)", "--reading-text:var(--text)", "--reading-muted:var(--muted)", "--reading-border:var(--border)"]) {
    assert.ok(reading.includes(token), `Missing theme token: ${token}`);
  }
  assert.match(reading, /\.reading-library \.reading-book-detail[^}]*background:var\(--panel-strong\)/);
  assert.match(reading, /\.reading-library \.reading-dashboard-grid article[^}]*background:var\(--reading-card\)/);
});

test("reader defaults to the saved app theme unless a reader-specific preference exists", () => {
  assert.match(readerComponent, /studyspace-reader-theme/);
  assert.match(readerComponent, /localStorage.getItem\('studyspace-theme'\)==='light'\?'paper':'night'/);
  assert.match(readerComponent, /aria-pressed=\{readerTheme===\"night\"\}/);
});

test("Paper, Sepia and Night reader palettes set explicit foregrounds for content and controls", () => {
  assert.match(reading, /\.reading-library \.reading-page\{[^}]*--reader-paper:#F4F0EC;[^}]*--reader-ink:#0A1931/);
  assert.match(reading, /\.reading-library\.reading-theme-sepia \.reading-page\{[^}]*--reader-paper:#F1E5CE;[^}]*--reader-ink:#493B2B/);
  assert.match(reading, /\.reading-library\.reading-theme-night \.reading-page\{[^}]*--reader-paper:#111B2D;[^}]*--reader-ink:#F0F4FC/);
  assert.match(reading, /reading-theme-night \.reading-page \.reading-question-options label/);
  assert.match(reading, /reading-theme-sepia \.reading-page \.reading-secondary/);
  assert.ok(contrast("0A1931", "F4F0EC") >= 4.5);
  assert.ok(contrast("493B2B", "F1E5CE") >= 4.5);
  assert.ok(contrast("F0F4FC", "111B2D") >= 7);
  assert.ok(contrast("C0CBDE", "111B2D") >= 7);
});

test("new Games surfaces use semantic app foreground and background tokens", () => {
  assert.match(games, /\.ss-games-shell\{color:var\(--text\)/);
  assert.match(games, /\.ss-game-options button[^}]*color:var\(--text\)/);
  assert.match(games, /\.ss-game-mapping select[^}]*background:var\(--bg2\)/);
});

test("Levels, badges and leaderboard keep labels readable in both app themes", () => {
  assert.match(gamification, /\.gamification-page\{color:var\(--text\)\}/);
  assert.match(gamification, /\.gamification-badge h3[^}]*color:var\(--text\)/);
  assert.match(gamification, /\.gamification-empty\{color:var\(--muted\);opacity:1\}/);
  assert.match(gamification, /\.gamification-leaderboard-row\{min-width:0\}/);
});


test("readable draft manuscripts open as clearly labelled previews without being published", () => {
  assert.match(readerComponent, /const MIN_CHAPTERS=10/);\n  assert.match(readerComponent, /const MIN_WORDS_PER_CHAPTER=3000/);\n  assert.match(readerComponent, /const MIN_BOOK_WORDS=30000/);\n  assert.match(readerComponent, /chapters\.length>=MIN_CHAPTERS&&chapters\.every\(chapter=>Boolean\(chapter\.body\?\.trim\(\)\)&&Number\(chapter\.word_count\)>=MIN_WORDS_PER_CHAPTER\)/);\n  assert.match(readerComponent, /chapters\.reduce\(\(total,chapter\)=>total\+Number\(chapter\.word_count\|\|0\),0\)>=MIN_BOOK_WORDS/);
  assert.match(readerComponent, /The next chapter is coming soon/);
  assert.match(readerComponent, /className="reading-card-open" onClick=\{\(\)=>\{if\(isReadableBook\(book\)\)openBook\(book\);else setSelectedBook\(book\)\}\}/);
  assert.match(readerComponent, /detailBook!\.status==='draft'\?'Read preview'/);
  assert.match(readerComponent, /Preview edition/);
  assert.match(readerComponent, /Coming soon · this book is being written and prepared/);
  assert.match(readerComponent, /status==='draft'&&<div className="reading-preview-notice"/);
});

test("Night reader body copy uses high-contrast ink rather than muted secondary text", () => {
  assert.match(reading, /\.reading-library\.reading-theme-night \.reading-page \.reading-prose p \{ color:#F0F4FC !important/);
  assert.match(reading, /\.reading-library\.reading-theme-night \.reading-page \.reading-chapter-kicker,[\s\S]*?color:#C0CBDE/);
  assert.ok(contrast("F0F4FC", "111B2D") >= 7);
  assert.ok(contrast("C0CBDE", "111B2D") >= 7);
});

test("Quiet Corner catalogue overrides inherited muted ink on the dark app theme", () => {
  assert.match(reading, /:root\[data-theme="dark"\] \.reading-library:not\(:has\(\.reading-page\)\)/);
  assert.match(reading, /--reading-text: #F2F5FC/);
  assert.match(reading, /--reading-muted: #D0D9E8/);
  assert.match(reading, /reading-library:not\(:has\(\.reading-page\)\) \.reading-book-card > p,[\s\S]*?color: #D0D9E8 !important/);
  assert.match(reading, /reading-library:not\(:has\(\.reading-page\)\) \.reading-library-controls input::placeholder[\s\S]*?color: #C3CEE0/);
  assert.ok(contrast("F2F5FC", "17243A") >= 7);
  assert.ok(contrast("D0D9E8", "17243A") >= 7);
});
