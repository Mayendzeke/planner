import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Student splash shows one quiet logo composition, a named greeting and the daily quote",()=>{
  const css=read("src/styles.css");
  const splashCss=css.slice(css.lastIndexOf("/* One calm entrance"));
  const splash=read("src/components/SplashScreen.tsx");
  assert.match(splash,/displayName/);
  assert.match(splash,/today\.text/);
  assert.match(css,/studyspace-splash-composition-in/);
  assert.ok(css.includes("animation:none !important;"));
  assert.doesNotMatch(css,/studyspace-splash-single-rise|studyspace-splash-single-colour|animation-delay:1\.2s|animation-delay:1\.74s|animation-delay:2\.18s/);
  assert.doesNotMatch(splash,/studyspace-splash-wordmark|studyspace-splash-app-name|studyspace-splash-divider|studyspace-splash-tagline|studyspace-splash-progress|studyspace-consortium-credit/);
  assert.match(css,/prefers-reduced-motion:reduce/);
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


test("Student splash keeps only the logo, named greeting and daily quote",()=>{
  const splash=read("src/components/SplashScreen.tsx");
  assert.match(splash,/displayName/);
  assert.match(splash,/today\.text/);
  for(const removed of ["studyspace-splash-wordmark","studyspace-splash-app-name","studyspace-splash-divider","studyspace-splash-tagline","studyspace-splash-progress","studyspace-consortium-credit"]) assert.ok(!splash.includes(removed));
});
