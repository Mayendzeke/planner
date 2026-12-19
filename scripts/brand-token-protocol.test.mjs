import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

test("Student app uses the shared StudySpace typography tokens", () => {
  assert.match(css, /--font-body:'DM Sans'/);
  assert.match(css, /--font-display:'DM Sans'/);
  assert.match(css, /font-family:var\(--font-body\)/);
});

test("dark and light themes use the shared StudySpace navy, platinum, purple and green palette", () => {
  assert.match(css, /--bg:#0A1931/);
  assert.match(css, /--bg2:#142B4A/);
  assert.match(css, /--brand-primary:#927DF5/);
  assert.match(css, /--brand-primary-strong:#927DF5/);
  assert.match(css, /--brand-secondary:#70D7B6/);
  assert.match(css, /--bg:#F4F0EC/);
  assert.match(css, /--bg2:#EAE5DF/);
  assert.match(css, /--brand-primary:#5D45C8/);
  assert.match(css, /--brand-primary-strong:#5D45C8/);
  assert.match(css, /--brand-secondary:#26866e/);
});
