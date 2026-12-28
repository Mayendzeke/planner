import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const app = read("src/App.tsx");
const access = read("src/components/StudentAccess.tsx");
const registration = read("src/components/GoogleRegistrationPage.tsx");
const edge = read("supabase/functions/complete-google-student-registration/index.ts");

test("Google sign-up is offered on the existing enrolment screen without replacing Student ID enrolment", () => {
  assert.match(access, /mode === "enrol" \? "Sign up with Google"/);
  assert.match(access, /mode === "enrol" \? "Sign up with Google" : "Continue with Google"/);
  assert.match(access, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === "true"/);
  assert.match(access, /Create student account/);
});

test("new Google-created pending learner profiles are routed to registration completion, not the workspace", () => {
  assert.match(app, /data\.role === "learner" && data\.account_status === "pending" && !data\.student_id/);
  assert.match(app, /setGoogleRegistrationRequired\(true\)/);
  assert.match(app, /<GoogleRegistrationPage/);
  assert.match(app, /setAccessRetry\(value => value \+ 1\)/);
});

test("the Google registration screen collects verified email, age, legal/preferred name, sex and country", () => {
  assert.match(registration, /email_confirmed_at/);
  assert.match(registration, /Full legal name/);
  assert.match(registration, /What should we call you\?/);
  assert.match(registration, /Date of birth/);
  assert.match(registration, /Country/);
  assert.match(registration, /Select your sex to complete registration/);
});

test("adult learners accept current terms; minors are sent to guardian verification and under-9 accounts are rejected", () => {
  assert.match(registration, /TERMS_VERSION/);
  assert.match(registration, /adultLearner/);
  assert.match(registration, /age < 18/);
  assert.match(registration, /age < 9/);
  assert.match(registration, /pending_guardian_verification/);
});

test("the server verifies the authenticated Google identity and only completes a pending learner profile", () => {
  assert.match(edge, /auth\.auth\.getUser\(token\)/);
  assert.match(edge, /identity\.provider === "google"/);
  assert.match(edge, /user\.email_confirmed_at/);
  assert.match(edge, /profile\.account_status !== "pending"/);
  assert.match(edge, /profile\.student_id/);
});

test("the server reuses the existing enrolment transaction, thirty-day trial and guardian gate", () => {
  assert.match(edge, /complete_public_studyspace_enrolment/);
  assert.match(edge, /pending_guardian_verification/);
  assert.match(edge, /trialHours: 720/);
  assert.match(edge, /2026-12-28-v10/);
  assert.match(edge, /studyspace_enrolment_capacity_available/);
  assert.match(edge, /completed === "capacity_reached"/);
  assert.match(edge, /crypto\.randomUUID\(\)/);
  assert.match(edge, /student_auth_attempts/);
  assert.match(edge, /Deno\.env\.get\("APP_ORIGIN"\) \?\? "https:\/\/mayendzeke\.github\.io"/);
  assert.match(edge, /Deno\.env\.get\("AUTH_RATE_LIMIT_PEPPER"\) \?\? serviceKey/);
});
