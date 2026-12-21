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

test("student splash reveals the drawn cap, then its colour and Student identity",()=>{assert.match(splash,/studyspace-splash-app-name">STUDENT/);assert.match(css,/studyspace-logo-background-in \.8s ease-out 2\.95s/);assert.match(css,/studyspace-text-in \.75s ease-out 3\.75s/);assert.match(css,/studyspace-text-in \.55s ease-out 4\.55s/);});
