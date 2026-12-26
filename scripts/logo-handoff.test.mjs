import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../src/styles.css",import.meta.url),"utf8");
const app=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8");
const splash=readFileSync(new URL("../src/components/SplashScreen.tsx",import.meta.url),"utf8");
const splashCss=readFileSync(new URL("../src/splash-experience.css",import.meta.url),"utf8");
const helper=readFileSync(new URL("../src/lib/logoTransition.ts",import.meta.url),"utf8");
test("student splash keeps the existing pencil-drawn cap animation",()=>{assert.match(splash,/studyspace-logo-cap-top/);assert.match(splashCss,/@keyframes studyspace-splash-cap-draw/);assert.match(splashCss,/studyspace-logo-cap-base/);assert.doesNotMatch(splashCss,/water-fill|water-filling/i);});
test("student splash logo hands off to the persistent toolbar brand without a duplicate sidebar target",()=>{assert.match(css,/studyspace-logo-flight/);assert.match(css,/\.topbar-brand-home \.brand-logo-image/);assert.doesNotMatch(css,/\.app-shell \.brand-mark \.brand-logo-image,\s*\.student-access-brand/);assert.match(css,/\.student-access-brand/);assert.match(css,/\.onboarding-brand/);assert.match(css,/\.terms-gate-brand/);assert.match(app,/runLogoHandoff/);assert.match(app,/splashDestinationReady/);assert.match(helper,/startViewTransition/);});
test("student logo handoff respects reduced-motion preferences",()=>{assert.match(helper,/prefers-reduced-motion/);assert.match(splashCss,/prefers-reduced-motion:\s*reduce/);assert.match(app,/setSplashDelayElapsed\(true\)/);});

test("student splash restores the branded greeting, role, quote and single-tile logo sequence",()=>{
  assert.match(splash,/studyspace-splash-welcome/);
  assert.match(splash,/displayName/);
  assert.match(splash,/studyspace-daily-content/);
  assert.match(splash,/studyspace-daily-content-label/);
  assert.match(splash,/today\.category/);
  assert.ok(splash.includes("today.text"));
  for(const restored of ["studyspace-splash-wordmark","studyspace-splash-app-name","studyspace-splash-divider","studyspace-splash-tagline","studyspace-splash-progress","studyspace-consortium-credit"]) assert.ok(splash.includes(restored),"Missing restored splash content: "+restored);
  assert.match(splashCss,/studyspace-splash-composition-in/);
  assert.match(splashCss,/studyspace-splash-tile-rise/);
  assert.match(splashCss,/studyspace-splash-cap-draw/);
  assert.match(splashCss,/studyspace-logo-colour[\s\S]*studyspace-splash-tile-rise/);
  assert.match(splashCss,/studyspace-logo-cap-top/);
  assert.match(splashCss,/prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(splashCss,/studyspace-splash-plinth-rise|backdrop-filter:blur\(18px\)/);
  assert.ok(app.includes("setTimeout(() => setSplashDelayElapsed(true), 10_000)"));
});
