import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../src/styles.css",import.meta.url),"utf8");
const app=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8");
const splash=readFileSync(new URL("../src/components/SplashScreen.tsx",import.meta.url),"utf8");
const helper=readFileSync(new URL("../src/lib/logoTransition.ts",import.meta.url),"utf8");
test("student splash keeps the existing pencil-drawn cap animation",()=>{assert.match(splash,/studyspace-logo-cap-top/);assert.match(css,/@keyframes studyspace-cap-draw/);assert.match(css,/studyspace-logo-cap-base/);assert.doesNotMatch(css,/water-fill|water-filling/i);});
test("student splash logo hands off to the persistent toolbar brand without a duplicate sidebar target",()=>{assert.match(css,/studyspace-logo-flight/);assert.match(css,/\.topbar-brand-home \.brand-logo-image/);assert.doesNotMatch(css,/\.app-shell \.brand-mark \.brand-logo-image,\s*\.student-access-brand/);assert.match(css,/\.student-access-brand/);assert.match(css,/\.onboarding-brand/);assert.match(css,/\.terms-gate-brand/);assert.match(app,/runLogoHandoff/);assert.match(app,/splashDestinationReady/);assert.match(helper,/startViewTransition/);});
test("student logo handoff respects reduced-motion preferences",()=>{assert.match(helper,/prefers-reduced-motion/);assert.match(css,/prefers-reduced-motion:\s*reduce/);assert.match(app,/setSplashDelayElapsed\(true\)/);});

test("student splash keeps its personal greeting and daily quote with one calm composition",()=>{
  const splashCss=css.slice(css.lastIndexOf("/* One calm entrance"));
  assert.match(splash,/studyspace-splash-welcome/);
  assert.match(splash,/displayName/);
  assert.match(splash,/studyspace-daily-content/);
  assert.ok(splash.includes("today.text"));
  for(const removed of ["studyspace-splash-wordmark","studyspace-splash-app-name","studyspace-splash-divider","studyspace-splash-tagline","studyspace-splash-progress","studyspace-consortium-credit"]) assert.ok(!splash.includes(removed),"Removed competing splash content: "+removed);
  assert.match(splashCss,/studyspace-splash-composition-in/);
  assert.match(splashCss,/\.studyspace-logo-cap-top,\.studyspace-logo-cap-base,\.studyspace-logo-cap-tassel[\\s\\S]*animation:none !important/);
  assert.doesNotMatch(splashCss,/studyspace-splash-single-rise|studyspace-splash-single-colour|animation-delay/);
  assert.match(splashCss,/prefers-reduced-motion:reduce/);
  assert.ok(app.includes("setTimeout(() => setSplashDelayElapsed(true), 1400)"));
});
