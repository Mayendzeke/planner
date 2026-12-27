import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Student splash restores the complete welcome composition and daily inspiration", () => {
  const splash = read("src/components/SplashScreen.tsx");
  const styles = read("src/splash-experience.css");
  const main = read("src/main.tsx");
  const app = read("src/App.tsx");

  for (const fragment of [
    "studyspace-splash-wordmark",
    "studyspace-splash-app-name",
    "studyspace-splash-divider",
    "studyspace-splash-welcome",
    "studyspace-splash-tagline",
    "studyspace-splash-progress",
    "studyspace-daily-content-label",
    "today.category",
    "today.text",
    "studyspace-consortium-credit",
    "displayName",
  ]) assert.ok(splash.includes(fragment), "Missing splash content: " + fragment);

  assert.match(app, /setTimeout\(\(\) => setSplashDelayElapsed\(true\), 10_000\)/);
  assert.match(styles, /studyspace-splash-progress-fill 8\.7s/);
  assert.match(styles, /@keyframes studyspace-splash-tile-rise/);
  assert.match(styles, /studyspace-logo-colour[\s\S]*studyspace-splash-tile-rise/);
  assert.match(styles, /studyspace-logo-cap-top[\s\S]*studyspace-splash-cap-draw/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.ok(main.indexOf('import "./splash-experience.css"') > main.indexOf('import "./components/MiaExperienceRefresh.css"'));
});

test("Student offline lock uses platform user verification and verifies the device signature locally", () => {
  const lock = read("src/lib/offlineDeviceUnlock.ts");
  const ui = read("src/components/OfflineDeviceLock.tsx");
  assert.match(lock, /authenticatorAttachment:\s*"platform"/);
  assert.match(lock, /userVerification:\s*"required"/);
  assert.match(lock, /getPublicKey\?\./);
  assert.match(lock, /crypto\.subtle\.verify/);
  assert.match(lock, /data\[32\]\s*&\s*0x04/);
  assert.match(lock, /studyspace:\$\{appId\}:offline-device-unlock/);
  assert.match(ui, /navigator\.onLine/);
  assert.match(ui, /verifyOfflineDeviceUnlock\(appId, userId\)/);
  assert.match(ui, /private key and screen-lock secret stay with your device/);
  assert.match(lock, /offline-device-unlock-disabled:v1/);
  assert.match(lock, /export function isOfflineDeviceUnlockDisabled/);
  assert.match(lock, /export function disableOfflineDeviceUnlock/);
  assert.match(lock, /localStorage\.removeItem\(storageKey\(appId, userId\)\)/);
  assert.match(ui, /role="switch"/);
  assert.match(ui, /aria-checked=\\{enabled\\}/);
  assert.match(ui, /Require device screen lock for offline access/);\n  assert.match(ui, /Turn off to skip device verification offline/);\n  assert.match(ui, /Turn on to protect offline access/);\n  assert.match(ui, /window\\.confirm/);
  assert.match(ui, /Your Study Space account sign-in, online security and existing offline access limits remain unchanged/);
  assert.match(ui, /setLocked\(!isOfflineDeviceUnlockDisabled\(appId, userId\)\)/);
  assert.match(ui, /document\.visibilityState === "hidden"/);
  assert.match(read("src/components/offline-device-lock.css"), /\\.offline-device-switch/);
});

test("Student offline preparation excludes MIΛ while preparing local learning and document modules", () => {
  const readiness = read("src/components/OfflineReadinessCard.tsx");
  const vite = read("vite.config.ts");
  const app = read("src/App.tsx");
  assert.match(readiness, /PdfViewer/);
  assert.match(readiness, /DocxViewer/);
  assert.match(readiness, /PowerPointDocumentViewer/);
  assert.match(readiness, /SpreadsheetViewer/);
  assert.doesNotMatch(readiness, /import\(["']\.\/MiaChat["']\)/);
  assert.match(vite, /MiaChat\|MiaStudio\|MiaMessageContent/);
  assert.match(app, /nextPage === "MIΛ" && !isOnline/);
  assert.match(app, /const miaUnavailable = name === "MIΛ" && !isOnline/);
  assert.match(app, /<OfflineDeviceLock appId="student"/);
});
