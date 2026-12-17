import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const helper = readFileSync(new URL("../src/lib/lazyImportRecovery.ts", import.meta.url), "utf8");
const pwa = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");

test("Progress lazy import retries once after refreshing the service worker and app shell", () => {
  assert.match(app, /recoverableLazyImport\(\(\) => import\("\.\/components\/StudentProgressPage"\), "progress-page"\)/);
  assert.match(helper, /navigator\.serviceWorker\?\.getRegistration\(\)/);
  assert.match(helper, /registration\?\.update\(\)/);
  assert.match(helper, /sessionStorage\.getItem\(recoveryKey\) === "1"/);
  assert.match(helper, /sessionStorage\.setItem\(recoveryKey, "1"\)/);
  assert.match(helper, /recoveryUrl\.searchParams\.set\("__ss_chunk_recovery", moduleKey\)/);
  assert.match(helper, /if \(alreadyRetried\) throw error/);
});

test("Progress page chunk is included in the Workbox precache instead of being ignored", () => {
  assert.doesNotMatch(pwa, /StudentProgressPage-\*\.js/);
  assert.match(pwa, /globPatterns:/);
  assert.match(pwa, /cleanupOutdatedCaches:\s*true/);
});
