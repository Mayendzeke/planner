import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const entry = read("src/main.tsx");
const boundary = read("src/components/StudentAppErrorBoundary.tsx");
const styles = read("src/student-app-error.css");

test("the Student app root is protected against post-auth render failures", () => {
  assert.match(entry, /import StudentAppErrorBoundary from "\.\/components\/StudentAppErrorBoundary"/);
  assert.match(entry, /<StudentAppErrorBoundary>\s*<React\.Suspense fallback=\{<StudentRootSuspenseFallback \/>\}>\s*<App\s*\/>\s*<\/React\.Suspense>\s*<\/StudentAppErrorBoundary>/);
});

test("render failures produce a recoverable, branded screen instead of an empty root", () => {
  assert.match(boundary, /static getDerivedStateFromError/);
  assert.match(boundary, /componentDidCatch/);
  assert.match(boundary, /role="alert"/);
  assert.match(boundary, /Your learning space could not open\./);
  assert.match(boundary, /window\.location\.reload\(\)/);
  assert.match(boundary, /Technical details for support/);
  assert.match(boundary, /Copy diagnostic/);
});

test("recovery screen respects mobile layout and reduced-motion preferences", () => {
  assert.match(styles, /@media \(max-width: 520px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
});
