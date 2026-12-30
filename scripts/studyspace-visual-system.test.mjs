import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const visual = readFileSync(new URL("../src/studyspace-visual-system.css", import.meta.url), "utf8");
const rounded = readFileSync(new URL("../src/student-rounded-ui.css", import.meta.url), "utf8");

test("Student loads the shared material system after its layout and 3D styles", () => {
  assert.ok(main.indexOf('import "./studyspace-visual-system.css";') > main.indexOf('import "./student-navigation-polish.css";'));
  assert.match(visual, /--ss-neo-raised:/);
  assert.match(visual, /--ss-neo-inset:/);
  assert.match(visual, /--ss-radius-card:18px/);
  assert.match(rounded, /--ss-radius-shell:22px/);
});

test("Student uses raised/inset neumorphism as its primary surface material", () => {
  assert.match(visual, /\.stat-card[\s\S]*?box-shadow:var\(--ss-neo-raised\)/);
  assert.match(visual, /\.search-box[\s\S]*?box-shadow:var\(--ss-neo-inset\)/);
  assert.match(visual, /\.primary-button/);
  assert.match(visual, /\.mia-composer textarea[\s\S]*?box-shadow:var\(--ss-neo-inset\)/);
});

const product = readFileSync(new URL("../src/student-product-design.css", import.meta.url), "utf8");

test("Student content surfaces stay solid while MIΛ keeps its separate workspace treatment", () => {
  assert.match(product, /\.app-shell:not\(\.app-shell-mia\)/);
  assert.match(product, /backdrop-filter:\s*none\s*!important/);
  assert.match(product, /\[class\*="glow"\]/);
  assert.doesNotMatch(product, /backdrop-filter:\s*blur\(/);
  assert.doesNotMatch(product, /linear-gradient|radial-gradient/);
  assert.match(product, /\.app-shell svg\\.lucide-sparkles/);
  assert.doesNotMatch(product, /app-shell:not\\(\\.app-shell-mia\\).*sparkles/);
  assert.match(visual, /\.app-shell-mia \.mia-header[\s\S]*?blur\(8px\)/);
  assert.match(visual, /\.app-shell-mia \.mia-history-drawer[\s\S]*?blur\(7px\)/);
  assert.match(visual, /prefers-reduced-transparency:reduce/);
  assert.match(visual, /prefers-reduced-motion:reduce/);
});
