import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("src/App.tsx", "utf8");
const main = readFileSync("src/main.tsx", "utf8");
const rounded = readFileSync("src/student-rounded-ui.css", "utf8");
const embedded = readFileSync("src/components/MiaEmbedded.css", "utf8");
const miaViewport = readFileSync("src/components/MiaViewportPolish.css", "utf8");
const browserSmoke = readFileSync("scripts/student-browser-smoke.mjs", "utf8");

test("MIΛ does not render the duplicate Student global toolbar", () => {
  assert.match(app, /\{page !== "MIΛ" && \(\s*<header className="topbar"/);
  assert.match(app, /<\/header>\s*\)\}/);
  assert.match(embedded, /\.app-shell-mia>\.main-area\.main-area-mia>\.topbar\{display:none!important\}/);
  assert.match(browserSmoke, /locator\("\.topbar"\)\.count\(\), 0/);
  assert.match(browserSmoke, /destination === "MIΛ" \? 0 : 1/);
  assert.match(browserSmoke, /locator\("\.mia-header"\)\.isVisible\(\)/);
  assert.match(browserSmoke, /getByRole\("button", \{ name: "More", exact: true \}\)\.click\(\)/);
});

test("the global toolbar remains available outside MIΛ on desktop and mobile", () => {
  assert.match(browserSmoke, /destination === "MIΛ" \? 0 : 1/);
  assert.match(browserSmoke, /global toolbar only outside MIΛ/);
  assert.match(browserSmoke, /global toolbar only outside MIΛ on mobile/);
});

test("the rounded surface contract is loaded after the base Student and 3D styles", () => {
  assert.ok(main.indexOf('import "./student-rounded-ui.css";') > main.indexOf('import "./student-3d-theme.css";'));
  assert.match(rounded, /--ss-radius-control:13px/);
  assert.match(rounded, /--ss-radius-card:18px/);
  assert.match(rounded, /--ss-radius-shell:22px/);
});

test("cards, controls, forms and MIΛ conversation bubbles use rounded corners", () => {
  assert.match(rounded, /\.glass-panel:not\(\.sidebar\)/);
  assert.match(rounded, /\.primary-button/);
  assert.match(rounded, /select/);
  assert.match(rounded, /\.mia-message-bubble\{\s*border-radius:16px!important/);
  assert.match(rounded, /\.mia-studio-shell\{\s*border-radius:var\(--ss-radius-shell\)!important/);
  assert.match(miaViewport, /\.mia-studio-shell\{[\s\S]*?border-radius:22px!important/);
  assert.match(miaViewport, /\.mia-header\{[\s\S]*?border-radius:21px 21px 0 0!important/);
  assert.match(miaViewport, /font-size:14px!important/);
  assert.match(miaViewport, /overflow:hidden!important/);
});
