import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const productionRedirect = "https://mayendzeke.github.io/planner/";
const supabase = readFileSync("src/lib/supabase.ts", "utf8");
const studentAccess = readFileSync("src/components/StudentAccess.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const accountSecurity = readFileSync("src/components/StudentAccountSecurity.tsx", "utf8");
const driveHelper = readFileSync("src/lib/studentGoogleDrive.ts", "utf8");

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

test("Google linking and Drive scope consent return to the published Student app", () => {
  const start = driveHelper.indexOf("export async function startGoogleDriveConnection(");
  assert.notEqual(start, -1, "Google Drive connection handler must exist");
  const end = driveHelper.indexOf("async function describeFunctionError(", start);
  assert.notEqual(end, -1, "Google Drive connection handler boundary must exist");
  const handler = driveHelper.slice(start, end);
  assert.ok(handler.includes("redirectTo: STUDENT_AUTH_REDIRECT_URL"));
  assert.ok(handler.includes('linkIdentity({ provider: "google", options })'));
  assert.ok(handler.includes('signInWithOAuth({ provider: "google", options })'));
  assert.ok(!handler.includes("redirectTo: window.location"));
});

test("Account security exposes the shared learner Google Drive connection component", () => {
  assert.ok(accountSecurity.includes("StudentGoogleDriveStorage"));
  assert.ok(accountSecurity.includes('from "./StudentGoogleDriveStorage"'));
});

test("Google Drive consent cannot start from localhost or a preview origin", () => {
  assert.ok(supabase.includes("export function isStudentProductionAppLocation"));
  assert.ok(supabase.includes("currentLocation.origin === expected.origin"));
  assert.ok(supabase.includes("currentLocation.pathname.startsWith(expectedPath)"));
  assert.ok(driveHelper.includes("window.location.origin !== new URL(STUDENT_AUTH_REDIRECT_URL).origin"));
  assert.ok(driveHelper.includes("redirectTo: STUDENT_AUTH_REDIRECT_URL"));
});
