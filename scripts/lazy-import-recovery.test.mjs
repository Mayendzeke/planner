import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const helper = readFileSync(new URL("../src/lib/lazyImportRecovery.ts", import.meta.url), "utf8");
const pwa = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");

test("Every Student lazy screen uses one-time stale-chunk recovery", () => {
  const lazyImports = [...app.matchAll(/lazy\(\(\) => import\(/g)];
  const recoverableImports = [...app.matchAll(/lazy\(\(\) => recoverableLazyImport\(/g)];
  assert.equal(lazyImports.length, 0, "no lazy screen should bypass recovery");
  assert.ok(recoverableImports.length >= 20, "all Student lazy screens should remain lazy-loaded and recoverable");
  assert.match(helper, /navigator\.serviceWorker\?\.getRegistration\(\)/);
  assert.match(helper, /registration\?\.update\(\)/);
  assert.match(helper, /sessionStorage\.getItem\(recoveryKey\) === "1"/);
  assert.match(helper, /sessionStorage\.setItem\(recoveryKey, "1"\)/);
  assert.match(helper, /recoveryUrl\.searchParams\.set\("__ss_chunk_recovery", moduleKey\)/);
  assert.match(helper, /if \(alreadyRetried\) throw error/);
});

test("Lazy screen chunks are not explicitly excluded from the Workbox precache", () => {
  assert.doesNotMatch(pwa, /StudentProgressPage-\*\.js/);
  assert.match(pwa, /globPatterns:/);
  assert.match(pwa, /cleanupOutdatedCaches:\s*true/);
});
