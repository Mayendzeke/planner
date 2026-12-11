import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const styles = await readFile(new URL("../src/styles.css", import.meta.url), "utf8");
const cssFiles = [
  "../src/components/AccountingLedgerLab.css",
  "../src/components/MathsInvestigationLab.css",
  "../src/components/LabActivityRunner.css",
];
const css = await Promise.all(cssFiles.map(path => readFile(new URL(path, import.meta.url), "utf8")));

test("Student light and dark themes define readable foreground and surface tokens", () => {
  assert.ok(styles.includes("--bg:#080e1c"));
  assert.ok(styles.includes("--text:#edf3ff"));
  assert.ok(styles.includes(':root[data-theme="light"]'));
  assert.ok(styles.includes("--bg:#F4F0EC"));
  assert.ok(styles.includes("--text:#0A1931"));
});

test("new Lab surfaces use shared theme tokens instead of fixed white backgrounds", () => {
  for (const file of css) {
    assert.ok(file.includes("var(--text"));
    assert.ok(file.includes("var(--panel"));
    assert.ok(file.includes("var(--border"));
    assert.ok(!file.includes("--text-primary"));
    assert.ok(!file.includes("--surface-card"));
  }
});
