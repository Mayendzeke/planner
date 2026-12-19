import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("student experience keeps the premium glass design layer", () => {
  assert.match(css, /Study Space premium glass experience/);
  assert.match(css, /\.glass-panel/);
  assert.match(css, /backdrop-filter:\s*blur/);
  assert.match(css, /--glass-depth/);
});

test("student interactions include depth, press feedback and reduced-motion support", () => {
  assert.match(css, /translateY\(-3px\).*perspective/s);
  assert.match(css, /:active/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test("student glass layer retains mobile and light-theme adaptations", () => {
  assert.match(css, /data-theme="light"/);
  assert.match(css, /max-width:\s*720px/);
});


function relativeLuminance(hex) {
  const rgb = hex.replace("#", "").match(/.{2}/g).map(value => parseInt(value, 16) / 255);
  const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrastRatio(foreground, background) {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("Student light and dark themes share the approved Study Space colour family", () => {
  assert.match(css, /--bg:#0A1931/);
  assert.match(css, /--bg2:#142B4A/);
  assert.match(css, /--text:#EDF2FA/);
  assert.match(css, /--violet:#927DF5/);
  assert.match(css, /--mint:#70D7B6/);
  assert.match(css, /--bg:#F4F0EC/);
  assert.match(css, /--bg2:#EAE5DF/);
  assert.match(css, /--brand-primary:#5D45C8/);
  assert.match(css, /--brand-secondary:#1C745D/);
});

test("approved light and dark palettes meet WCAG AA text contrast", () => {
  assert.ok(contrastRatio("#0A1931", "#F4F0EC") >= 4.5);
  assert.ok(contrastRatio("#5D45C8", "#F4F0EC") >= 4.5);
  assert.ok(contrastRatio("#F4F0EC", "#6B55D0") >= 4.5);
  assert.ok(contrastRatio("#F4F0EC", "#5D45C8") >= 4.5);
  assert.ok(contrastRatio("#EDF2FA", "#0A1931") >= 4.5);
  assert.ok(contrastRatio("#927DF5", "#0A1931") >= 4.5);
  assert.ok(contrastRatio("#70D7B6", "#0A1931") >= 4.5);
});

test("Student typography uses the shared self-hosted DM Sans font without remote font providers", () => {
  assert.match(css, /@font-face\{font-family:'DM Sans'/);
  assert.match(css, /studyspace-website\/assets\/fonts\/dm-sans-latin-wght-normal\.woff2/);
  assert.doesNotMatch(css, /fonts\.googleapis\.com|Manrope/);
});
test("Student light palette keeps accessible purple text and dark purple controls", () => {
  assert.match(css, /--bg:#F4F0EC/);
  assert.match(css, /--violet:#5D45C8/);
  assert.match(css, /linear-gradient\(135deg,#6B55D0,#5d45c8\)/);
});
