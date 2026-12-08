import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { withTimeout } from "../src/lib/withTimeout.js";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const app = read("src/App.tsx");
const access = read("src/components/StudentAccess.tsx");
const googleRegistration = read("src/components/GoogleRegistrationPage.tsx");
const startupStatus = read("src/components/StartupStatus.tsx");
const startupCss = read("src/startup-status.css");

test("the full branded splash is rendered in one place only", () => {
  assert.equal((app.match(/<SplashScreen\\b/g) || []).length, 1);
  assert.match(app, /setTimeout\\(\\(\\) => setSplashDelayElapsed\\(true\\), 8000\\)/);
  assert.match(app, /if \\(!splashDelayElapsed \\|\\| splashElapsed\\) return/);
});

test("post-intro authentication and hydration gates use a separate status view", () => {
  assert.match(app, /if \\(!cloudAuthReady\\) return <StartupStatus/);
  assert.match(app, /if \\(accessLoading\\) return <StartupStatus/);
  assert.match(app, /if \\(termsAccepted === null\\) return <StartupStatus/);
  assert.match(app, /if \\(profileOwnerId !== cloudUserId\\) return <StartupStatus/);
  assert.match(app, /if \\(!ready\\) return <StartupStatus/);
  assert.match(startupStatus, /aria-live="polite"/);
  assert.match(startupStatus, /aria-busy="true"/);
  assert.match(startupCss, /prefers-reduced-motion: reduce/);
});

test("the startup session read subscribes before the initial read and has a bounded failure path", () => {
  const subscription = app.indexOf("supabase.auth.onAuthStateChange");
  const sessionRead = app.indexOf("supabase.auth.getSession()");
  assert.ok(subscription >= 0 && sessionRead > subscription);
  assert.match(app, /authEventReceived/);
  assert.match(app, /withTimeout\\([\\s\\S]*?supabase\\.auth\\.getSession\\(\\)[\\s\\S]*?12000/);
  assert.match(app, /setAuthInitializationError/);
});

test("account access, cloud profile hydration and IndexedDB hydration cannot leave the UI waiting forever", () => {
  assert.match(app, /withTimeout\\(supabase![\\s\\S]*?\\.single\\(\\), 15000/);
  assert.match(app, /withTimeout\\(Promise\\.all\\(\\[[\\s\\S]*?student_subjects[\\s\\S]*?15000/);
  assert.match(app, /withTimeout\\(Promise\\.all\\(\\[plannerDb\\.subjects\\.toArray\\(\\)/);
  assert.match(app, /catch \\(reason\\) \\{[\\s\\S]*?setAccessLoading\\(false\\)/);
});

test("Google and Student ID sign-in, enrolment, and session storage have bounded requests", () => {
  assert.match(access, /withTimeout\\(supabase\\.auth\\.signInWithOAuth\\(/);
  assert.match(access, /withTimeout\\(supabase\\.functions\\.invoke\\("enrol-learner"/);
  assert.equal((access.match(/withTimeout\\(supabase\\.functions\\.invoke\\("student-sign-in"/g) || []).length, 2);
  assert.equal((access.match(/withTimeout\\(supabase\\.auth\\.setSession\\(/g) || []).length, 2);
});

test("Google registration verifies the user before completion and gives visible recovery errors", () => {
  assert.match(googleRegistration, /withTimeout\\(supabase\\.auth\\.getUser\\(\\)/);
  assert.match(googleRegistration, /withTimeout\\(supabase\\.auth\\.getSession\\(\\)/);
  assert.match(googleRegistration, /withTimeout\\(supabase\\.auth\\.getUser\\(session\\.access_token\\)/);
  assert.match(googleRegistration, /withTimeout\\(supabase\\.functions\\.invoke\\("complete-google-student-registration"/);
  assert.match(googleRegistration, /Google account could not be verified/);
});

test("withTimeout resolves successful work without changing its result", async () => {
  const result = await withTimeout(Promise.resolve({ ok: true, value: 42 }), 100, "unexpected timeout");
  assert.deepEqual(result, { ok: true, value: 42 });
});

test("withTimeout rejects stalled work with the readable recovery message", async () => {
  await assert.rejects(
    withTimeout(new Promise(resolve => setTimeout(resolve, 40)), 5, "The sign-in check timed out."),
    /The sign-in check timed out/,
  );
});
