import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/components/ReadingLibrary.css', 'utf8');

function luminance(hex) {
  const channels = hex.match(/[a-f0-9]{2}/gi).map(value => parseInt(value, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

test('book pages use a dedicated warm-paper reading surface in either app theme', () => {
  assert.match(css, /\.reading-library:has\(\.reading-page\)/);
  assert.match(css, /--reader-paper:\s*#F4F0EC/i);
  assert.match(css, /--reader-ink:\s*#0A1931/i);
  assert.match(css, /\.reading-page\s*\{[^}]*background:\s*var\(--reader-paper/i);
  assert.match(css, /\.reading-page\s*\{[^}]*color:\s*var\(--reader-ink/i);
});

test('reading ink meets WCAG AA normal-text contrast on the paper surface', () => {
  const ratio = (Math.max(luminance('0A1931'), luminance('F4F0EC')) + 0.05) / (Math.min(luminance('0A1931'), luminance('F4F0EC')) + 0.05);
  assert.ok(ratio >= 4.5, `Reader contrast is ${ratio.toFixed(2)}:1`);
});

test('reading measure, leading and responsive layout support sustained reading', () => {
  assert.match(css, /max-width:\s*66ch/);
  assert.match(css, /line-height:\s*1\.92/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(max-width:\s*420px\)/);
});

test('reader controls and focus indicators remain visible and keyboard accessible', () => {
  assert.match(css, /\.reading-page\s+:focus-visible|\.reading-page :focus-visible/);
  assert.match(css, /min-height:\s*42px/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});


test('empty Reading Room explains the full-length quality standard', () => {
  const reader = readFileSync('src/components/ReadingLibrary.tsx', 'utf8');
  assert.match(reader, /Full-length books are being prepared/);
  assert.match(reader, /50-page reading standard/);
});


test('reader typography and page-width preferences persist safely on this device', () => {
  const reader = readFileSync('src/components/ReadingLibrary.tsx', 'utf8');
  assert.match(reader, /fontScale,setFontScale\]=useState\(\(\)=>\{try\{/);
  assert.match(reader, /Math\.max\(\.85,Math\.min\(1\.4,value\)\)/);
  assert.match(reader, /studyspace-reader-font-scale/);
  assert.match(reader, /studyspace-reader-spacing/);
  assert.match(reader, /studyspace-reader-wide-page/);
  assert.match(reader, /value==='standard'\|\|value==='wide'\|\|value==='relaxed'/);
  assert.match(reader, /\[fontScale\]\)/);
  assert.match(reader, /\[lineSpacing\]\)/);
  assert.match(reader, /\[widePage\]\)/);
  assert.match(reader, /return 1\.1/);
});
