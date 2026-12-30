import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/depth-experience.css", "utf8");
const entry = readFileSync("src/main.tsx", "utf8");

test("Student loads entry refinements after the depth, responsive and MIΛ visual layers", () => {
  const imports = [...entry.matchAll(/import ["']\.\/([^"']+\.css)["'];?/g)].map(match => match[1]);
  assert.ok(imports.indexOf("depth-experience.css") < imports.indexOf("responsive-shell-audit.css"));
  assert.ok(imports.indexOf("responsive-shell-audit.css") < imports.indexOf("components/MiaExperienceRefresh.css"));
  assert.ok(imports.indexOf("components/MiaExperienceRefresh.css") < imports.indexOf("splash-experience.css"));
  assert.ok(imports.indexOf("splash-experience.css") < imports.indexOf("student-entry-finish.css"));
  assert.ok(imports.indexOf("student-entry-finish.css") < imports.indexOf("student-navigation-unified.css"));
  assert.equal(imports.at(-1), "student-product-design.css");
  assert.match(source, /--ss-depth-card:/);
  assert.match(source, /--ss-depth-control:/);
  assert.match(source, /--ss-depth-inset:/);
});

test("Student cards, icon wells and navigation have distinct depth levels", () => {
  assert.match(source, /\.stat-card/);
  assert.match(source, /\.settings-card/);
  assert.match(source, /\.stat-icon/);
  assert.match(source, /\.sidebar \.nav-item\.active/);
  assert.match(source, /\.mobile-bottom-nav/);
  assert.match(source, /--ss-depth-card-hover:/);
});

test("Student fields are recessed and actions have clear raised and pressed states", () => {
  assert.match(source, /box-shadow:var\(--ss-depth-inset\)!important/);
  assert.match(source, /box-shadow:var\(--ss-depth-control\)!important/);
  assert.match(source, /box-shadow:var\(--ss-depth-pressed\)!important/);
  assert.match(source, /:focus-visible/);
});

test("MIΛ receives tactile message, prompt and composer surfaces without global blur", () => {
  assert.match(source, /\.app-shell-mia/);
  assert.match(source, /\.mia-message-bubble/);
  assert.match(source, /\.mia-prompt-card/);
  assert.match(source, /\.mia-composer/);
  assert.doesNotMatch(source, /backdrop-filter\s*:/);
});

test("Reduced-motion preferences keep the interface stable", () => {
  assert.match(source, /prefers-reduced-motion:reduce/);
  assert.match(source, /transition:none!important/);
});
