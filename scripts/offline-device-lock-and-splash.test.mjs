import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Student splash preserves its fog background and layers a 3D rounded-square before the cap drawing", () => {
  const css = read("src/styles.css");
  const splash = read("src/components/SplashScreen.tsx");
  assert.match(css, /\.studyspace-splash\{[^}]*radial-gradient\(ellipse at 50% 42%,rgba\(119,100,222/);
  assert.match(splash, /<rect className="studyspace-logo-colour" x="0" y="0" width="512" height="512" rx="112"/);
  assert.match(splash, /className="studyspace-logo-cap-top"/);
  assert.match(css, /\.studyspace-splash-logo-stage::before/);
  assert.match(css, /@keyframes studyspace-plinth-rise/);
  assert.match(css, /perspective:\s*1100px/);
  assert.match(css, /studyspace-logo-background-in \.72s[^}]*\.82s/);
  assert.ok(css.includes(".studyspace-logo-cap-top {\n  animation-duration: .82s;\n  animation-delay: 1.58s;"));
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.doesNotMatch(css, /water-fill|water-filling/i);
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


test("Student splash keeps only the logo, one Study Space wordmark and a minimal loader",()=>{
  const splash=read("src/components/SplashScreen.tsx");
  const css=read("src/styles.css");
  assert.match(splash, /className="studyspace-splash-logo-stage"/);
  assert.match(splash, /className="studyspace-splash-wordmark">Study Space<\/div>/);
  assert.match(splash, /className="studyspace-splash-progress"/);
  for(const removed of ["studyspace-splash-app-name","studyspace-splash-divider","studyspace-splash-welcome","studyspace-splash-tagline","studyspace-daily-content","studyspace-consortium-credit","studyspace-splash-status","studyspace-splash-footnote"]) assert.ok(!splash.includes(removed), "Removed splash clutter: "+removed);
  assert.match(css, /Minimal splash finish: one logo, one wordmark and one restrained loading line/);
  assert.match(css, /studyspace-splash-logo-stage::after,[\s\S]*?studyspace-splash-halo \{ display:none !important/);
  assert.match(css, /studyspace-splash-progress\s*\{\s*width:124px/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
