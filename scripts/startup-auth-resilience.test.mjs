import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { withTimeout } from "../src/lib/withTimeout.js";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const count = (source, fragment) => source.split(fragment).length - 1;
const app = read("src/App.tsx");
const access = read("src/components/StudentAccess.tsx");
const googleRegistration = read("src/components/GoogleRegistrationPage.tsx");
const startupStatus = read("src/components/StartupStatus.tsx");
const startupCss = read("src/startup-status.css");

test("the full branded splash is rendered in one place only", () => {
  assert.equal(count(app, "<SplashScreen"), 1);
  assert.ok(app.includes("setTimeout(() => setSplashDelayElapsed(true), 8000)"));
  assert.match(app, /if\s*\(!splashDelayElapsed\s*\|\|\s*splashElapsed\s*\|\|\s*splashHandoffStartedRef\.current\)\s*return/);
  assert.ok(app.includes("const splashHandoffStartedRef = useRef(false)"));
  assert.ok(app.includes("splashHandoffStartedRef.current = true"));
});

test("post-intro authentication and hydration gates use a separate status view", () => {
  for (const gate of [
    "if (!cloudAuthReady) return <StartupStatus",
    "if (accessLoading) return <StartupStatus",
    "if (termsAccepted === null) return <StartupStatus",
    "if (profileOwnerId !== cloudUserId) return <StartupStatus",
    "if (!ready) return <StartupStatus",
  ]) assert.ok(app.includes(gate), "Missing non-splash state: " + gate);
  assert.ok(startupStatus.includes('aria-live="polite"'));
  assert.ok(startupStatus.includes("aria-busy={busy}"));
  assert.ok(startupStatus.includes("busy ? <LoaderCircle"));
  assert.ok(startupStatus.includes("<AlertCircle"));
  assert.ok(startupCss.includes("prefers-reduced-motion: reduce"));
  assert.ok(startupCss.includes("var(--bg, #171c29)"));
});

test("the startup session read subscribes before the initial read and has a bounded failure path", () => {
  const subscription = app.indexOf("supabase.auth.onAuthStateChange");
  const sessionRead = app.indexOf("supabase.auth.getSession()");
  assert.ok(subscription >= 0 && sessionRead > subscription);
  assert.ok(app.includes("authEventReceived"));
  assert.ok(app.includes("withTimeout(\n      supabase.auth.getSession(),\n      12000"));
  assert.ok(app.includes("setAuthInitializationError"));
});

test("account access, cloud profile hydration and IndexedDB hydration cannot leave the UI waiting forever", () => {
  assert.ok(app.includes("withTimeout(supabase!\n        .from(\"profiles\")"));
  assert.ok(app.includes('.single(), 15000, "The account access check timed out.'));
  assert.ok(app.includes("withTimeout(Promise.all([\n          supabase.from(\"profiles\")"));
  assert.ok(app.includes("The learning profile request timed out."));
  assert.ok(app.includes("setProfileRestoreError(reason instanceof Error"));
  assert.ok(app.includes("if (profileRestoreError) return <StartupStatus"));
  assert.ok(app.includes("actionLabel=\"Try again\""));
  assert.ok(app.includes("}, [cloudUserId, termsAccepted, accessRetry]);"));
  assert.ok(app.includes("withTimeout(Promise.all([plannerDb.subjects.toArray()"));
  assert.ok(app.includes("setAccessLoading(false)"));
});

test("Google and Student ID sign-in, enrolment, and session storage have bounded requests", () => {
  assert.ok(access.includes("withTimeout(supabase.auth.signInWithOAuth("));
  assert.ok(access.includes('withTimeout(supabase.functions.invoke("enrol-learner"'));
  assert.ok(access.includes('withTimeout(supabase.functions.invoke("guardian-consent"'));
  assert.equal(count(access, 'withTimeout(supabase.functions.invoke("student-sign-in"'), 2);
  assert.equal(count(access, "withTimeout(supabase.auth.setSession("), 2);
});

test("Google registration verifies the user before completion and gives visible recovery errors", () => {
  assert.ok(googleRegistration.includes("withTimeout(\n          supabase.auth.getUser()"));
  assert.ok(googleRegistration.includes("withTimeout(supabase.auth.getSession()"));
  assert.ok(googleRegistration.includes("withTimeout(supabase.auth.getUser(session.access_token)"));
  assert.ok(googleRegistration.includes('withTimeout(supabase.functions.invoke("complete-google-student-registration"'));
  assert.ok(googleRegistration.includes("Google account could not be verified"));
});

test("withTimeout resolves successful work without changing its result", async () => {
  const result = await withTimeout(Promise.resolve({ ok: true, value: 42 }), 100, "unexpected timeout");
  assert.deepEqual(result, { ok: true, value: 42 });
});

test("withTimeout rejects stalled work with the readable recovery message", async () => {
  await assert.rejects(
    withTimeout(new Promise(resolve => setTimeout(resolve, 40)), 5, "The sign-in check timed out."),
    error => error instanceof Error && error.message === "The sign-in check timed out.",
  );
});


test("Student sign-in and enrolment are separate, individually labelled 3D actions", () => {
  assert.match(access, /className="student-access-tabs" aria-label="Choose an account action"/);
  assert.match(access, /<strong>Sign in<\/strong><small>Returning learner<\/small>/);
  assert.match(access, /<strong>Enrol<\/strong>/);
  assert.match(access, /aria-pressed=\{mode === "signin"\}/);
  assert.match(access, /aria-pressed=\{mode === "enrol"\}/);
  const authCss = read("src/auth-experience.css");
  assert.match(authCss, /\.student-access-tabs\{[\s\S]*?gap:12px;[\s\S]*?background:transparent/);
  assert.match(authCss, /\.student-access-tabs button\.active\{[\s\S]*?linear-gradient\(145deg,#927DF5/);
  assert.match(authCss, /\.student-access-tab-icon/);
  assert.match(authCss, /\.student-access-tab-copy/);
});

test("the official graduation-cap splash has a raised 3D platform and glass surface", () => {
  const splash = read("src/components/SplashScreen.tsx");
  const splashCss = read("src/styles.css");
  assert.match(splash, /className="studyspace-splash-logo"/);
  assert.match(splash, /className="studyspace-splash-logo-stage"/);
  assert.match(splashCss, /\.studyspace-splash-content\{[\s\S]*?backdrop-filter:blur\(18px\)/);
  assert.match(splashCss, /\.studyspace-splash-logo-stage::before\{[\s\S]*?rotateX\(52deg\)/);
});


test("the splash raises its 3D plinth before drawing the cap and fills the logo only after the sketch", () => {
  const splash = read("src/components/SplashScreen.tsx");
  const splashCss = read("src/styles.css");
  assert.match(splash, /className="studyspace-splash-logo-stage"/);
  assert.match(splashCss, /studyspace-splash-plinth-rise/);
  assert.match(splashCss, /studyspace-logo-cap-top\{animation-delay:1\.2s!important\}/);
  assert.match(splashCss, /studyspace-logo-cap-tassel\{animation-delay:3\.12s!important\}/);
  assert.match(splashCss, /studyspace-logo-colour\{animation-delay:4s!important\}/);
  assert.match(splashCss, /view-transition-name:\s*studyspace-logo-flight/);
  assert.match(splashCss, /prefers-reduced-motion:reduce[\s\S]*?studyspace-splash-logo-stage::before/);
});
