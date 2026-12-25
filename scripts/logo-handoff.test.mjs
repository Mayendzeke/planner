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

test("student splash uses one Study Space wordmark after the coloured 3D cap is drawn",()=>{
  assert.match(splash,/studyspace-splash-wordmark">Study Space/);
  assert.doesNotMatch(splash,/studyspace-splash-app-name|studyspace-splash-divider|studyspace-splash-welcome|studyspace-splash-tagline|studyspace-daily-content|studyspace-consortium-credit/);
  assert.match(css,/studyspace-logo-background-in \.72s cubic-bezier\(\.2,\.8,\.2,1\) \.82s/);
  assert.match(css,/studyspace-logo-cap-top \{[\s\S]*?animation-delay: 1\.58s;/);
  assert.match(css,/studyspace-logo-cap-tassel \{[\s\S]*?animation-delay: 3\.13s;/);
  assert.match(css,/studyspace-splash-wordmark[\s\S]*?3\.75s forwards/);
});
