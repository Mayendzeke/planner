import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const app = read("src/App.tsx");
const entry = read("src/main.tsx");
const handoff = read("src/lib/logoTransition.ts");
const smoke = read("scripts/student-browser-smoke.mjs");
const errorBoundary = read("src/components/StudentAppErrorBoundary.tsx");

test("all page navigation updates that can reveal lazy screens are React transitions", () => {
  assert.match(app, /startTransition/);
  assert.match(app, /const navigateToPage = useCallback\(\(nextPage: Page\) => \{[\s\S]*?startTransition\(\(\) => \{[\s\S]*?setPage\(nextPage\);[\s\S]*?setPageMotionEnabled\(!isMiaHandoff\);[\s\S]*?\}\);/);
  const directPageUpdates = app.match(/\bsetPage\s*\(/g) || [];
  assert.equal(directPageUpdates.length, 1, "Only the transition helper may call setPage directly.");
});

test("auth session changes and splash handoff do not force synchronous lazy renders", () => {
  assert.match(app, /startTransition\(\(\) => \{\s*setCloudUserId\(nextUserId\)/);
  assert.match(app, /startTransition\(\(\) => \{\s*setCloudUserId\(initialUserId\)/);
  assert.match(handoff, /startTransition\(update\)/);
  assert.doesNotMatch(handoff, /flushSync/);
});

test("lazy app content always has a Suspense recovery surface", () => {
  assert.match(entry, /React\.Suspense fallback=\{<StudentRootSuspenseFallback \/>\}/);
  assert.match(app, /<Suspense fallback=\{<section className="glass-panel loading-panel" role="status">[\s\S]*?Opening your profile…[\s\S]*?<StudentProfileEditor/);
});

test("browser smoke rejects React 426 synchronous Suspense failures", () => {
  assert.match(smoke, /Minified React error #426/);
  assert.match(smoke, /reactSuspenseErrors\.length, 0/);
});

test("workspace diagnostic captures the React component trace without sending it remotely", () => {
  assert.match(errorBoundary, /componentStack/);
  assert.match(errorBoundary, /Component trace:/);
  assert.match(errorBoundary, /console\.error/);
});
