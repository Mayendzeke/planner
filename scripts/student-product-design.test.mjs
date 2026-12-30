import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const main = read("src/main.tsx");
const app = read("src/App.tsx");
const design = read("src/student-product-design.css");
const mobile = read("src/mobile-experience-polish.css");
const family = read("src/studyspace-visual-system.css");

test("the clean product stylesheet is the final global visual authority", () => {
  const authIndex = main.indexOf('import "./auth-neu.css"');
  const designIndex = main.indexOf('import "./student-product-design.css"');
  assert.ok(authIndex >= 0 && designIndex > authIndex, "The Student product stylesheet must load after the account-entry stylesheet and legacy app layers.");
  assert.equal(main.lastIndexOf('import "./student-product-design.css"'), designIndex);
});

test("the redesigned app shell excludes MIΛ and does not restyle the account-entry experience", () => {
  assert.match(design, /\.app-shell:not\(\.app-shell-mia\)/);
  assert.doesNotMatch(design, /\.student-access-shell|\.student-access-card|\.sa-page/);
  assert.doesNotMatch(design, /\.app-shell-mia\s*[, {>]/);
});

test("all non-MIΛ app surfaces render without backdrop blur", () => {
  assert.match(design, /\.app-shell:not\(\.app-shell-mia\)\s*\*,[\s\S]*?backdrop-filter:\s*none !important/);
  assert.match(design, /\.glass-panel:not\(\.sidebar\)[\s\S]*?background:\s*var\(--ss-surface\) !important/);
  assert.doesNotMatch(design, /backdrop-filter:\s*blur\(/);
  assert.doesNotMatch(mobile, /\.app-shell(?:\s|>)\.glass-panel[^\n]*blur\(/);
  assert.doesNotMatch(family, /backdrop-filter:\s*blur\(var\(--ss-glass-blur\)\)/);
});

test("decorative shimmer, ambient bloom and confetti are removed from Student pages", () => {
  assert.match(design, /\.ss-motion-organic-shimmer::after[\s\S]*?display:\s*none !important/);
  assert.match(design, /\.ss-motion-confetti::after[\s\S]*?display:\s*none !important/);
  assert.match(design, /svg\.lucide-sparkles\s*\{\s*display:\s*none !important/);
  assert.doesNotMatch(app, /Sparkles/);
});

test("the product palette retains navy, purple and platinum, with green reserved for success", () => {
  assert.match(design, /--ss-page:\s*#0D1628/);
  assert.match(design, /--ss-purple:\s*#B3A6FF/);
  assert.match(design, /--ss-platinum:\s*#D9D9D9/);
  assert.match(design, /--ss-success:\s*#70D7B6/);
});

test("the shared Student interface uses solid surfaces and readable typography", () => {
  assert.match(design, /background:\s*#101F36 !important/);
  assert.match(design, /font-size:\s*13px !important/);
  assert.match(design, /font-size:\s*11px !important/);
  assert.match(design, /\.primary-button\s*\{[\s\S]*?background:\s*var\(--ss-purple-strong\) !important[\s\S]*?background-image:\s*none !important/);
  assert.doesNotMatch(design, /linear-gradient|radial-gradient/);
});
