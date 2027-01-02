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

test("the streamlined splash with greeting and daily quote is rendered in one place only", () => {
  assert.equal(count(app, "<SplashScreen"), 1);
  assert.ok(app.includes("setTimeout(() => setSplashDelayElapsed(true), 10_000)"));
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
  assert.match(access, /className="student-access-actions"/);
  assert.match(access, /aria-label="Choose an account action"/);
  assert.match(access, /className=\{"student-access-action"/);
  assert.match(access, /<strong>Sign in<\/strong><small>Already have a learner account<\/small>/);
  assert.match(access, /<strong>Create account<\/strong>/);
  assert.match(access, /aria-pressed=\{mode === "signin"\}/);
  assert.match(access, /aria-pressed=\{mode === "enrol"\}/);
  const authCss = read("src/student-entry-finish.css");
  assert.match(authCss, /\.student-access-actions[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(authCss, /\.student-access-action\.active[\s\S]*?linear-gradient\(145deg,#927DF5/);
  assert.match(authCss, /\.student-access-action-icon/);
  assert.match(authCss, /\.student-access-action-copy/);
});

test("the official graduation-cap splash appears fully formed in one clean composition", () => {
  const splash = read("src/components/SplashScreen.tsx");
  const css = read("src/styles.css");
  const splashCss = read("src/splash-experience.css");
  assert.match(splash, /className="studyspace-splash-logo"/);
  assert.match(splash, /className="studyspace-splash-logo-stage"/);
  assert.match(splash, /<rect className="studyspace-logo-colour" x="0" y="0" width="512" height="512" rx="112"/);
  assert.match(css, /\.studyspace-splash\{[^}]*radial-gradient\(ellipse at 50% 42%/);
  assert.match(splashCss, /studyspace-splash-composition-in/);
  assert.match(splashCss, /\.studyspace-logo-colour\s*\{/);
  assert.match(splashCss, /\.studyspace-logo-cap-top,\s*\.studyspace-logo-cap-base,\s*\.studyspace-logo-cap-tassel\s*\{/);
  assert.match(splashCss, /studyspace-splash-tile-rise/);
  assert.match(splashCss, /studyspace-splash-cap-draw/);
  assert.match(splashCss, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(splashCss, /studyspace-splash-plinth-rise|backdrop-filter:blur\(18px\)/);
});
