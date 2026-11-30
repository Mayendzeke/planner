import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const productionRedirect = "https://mayendzeke.github.io/planner/";
const supabase = readFileSync("src/lib/supabase.ts", "utf8");
const studentAccess = readFileSync("src/components/StudentAccess.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const accountSecurity = readFileSync("src/components/StudentAccountSecurity.tsx", "utf8");

test("the shared Google OAuth redirect is the published Student app URL", () => {
  assert.ok(supabase.includes('export const STUDENT_AUTH_REDIRECT_URL = "' + productionRedirect + '";'));
});

test("Google sign-in returns to the published Student app", () => {
  const start = studentAccess.indexOf("async function signInWithLinkedGoogle()");
  assert.notEqual(start, -1, "Google sign-in handler must exist");
  const end = studentAccess.indexOf("\n  async function submit(", start);
  assert.notEqual(end, -1, "Google sign-in handler boundary must exist");
  const handler = studentAccess.slice(start, end);
  assert.ok(handler.includes("redirectTo: STUDENT_AUTH_REDIRECT_URL"));
  assert.ok(!handler.includes("redirectTo: window.location"));
});

test("Google account linking returns to the published Student app", () => {
  const start = app.indexOf("async function connectGoogleFromPrompt()");
  assert.notEqual(start, -1, "Google linking handler must exist");
  const end = app.indexOf("\n  async function acceptCurrentTerms(", start);
  assert.notEqual(end, -1, "Google linking handler boundary must exist");
  const handler = app.slice(start, end);
  assert.ok(handler.includes("redirectTo: STUDENT_AUTH_REDIRECT_URL"));
  assert.ok(!handler.includes("redirectTo: window.location"));
});

test("Google linking from Account security returns to the published Student app", () => {
  const start = accountSecurity.indexOf("async function connectGoogle()");
  assert.notEqual(start, -1, "Account security Google linking handler must exist");
  const end = accountSecurity.indexOf("\\n  async function updatePassword(", start);
  assert.notEqual(end, -1, "Account security Google linking handler boundary must exist");
  const handler = accountSecurity.slice(start, end);
  assert.ok(handler.includes("redirectTo: STUDENT_AUTH_REDIRECT_URL"));
  assert.ok(!handler.includes("redirectTo: window.location"));
});
