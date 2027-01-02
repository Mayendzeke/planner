import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const access = read("../src/components/StudentAccess.tsx");
const edge = read("../supabase/functions/student-sign-in/index.ts");
const migration = read("../supabase/migrations/20270102105500_student_google_email_password_login.sql");

test("the sign-in form accepts a Student ID or linked Google email without changing enrolment identifiers", () => {
  assert.match(access, /Student ID or linked Google email/);
  assert.match(access, /placeholder="STU-AB12CD34 or you@gmail\.com"/);
  assert.match(access, /body: \{ identifier: studentId\.trim\(\), password \}/);
  assert.match(access, /you need a Study Space password/);
  assert.match(access, /This is not your Google password/);
  assert.match(access, /const showStudentIdField = \(mode: "signin" \| "enrol"\) => mode === "signin" \|\| \(mode === "enrol" && !publicEnrolmentEnabled\)/);
});

test("the sign-in Edge Function keeps Student ID compatibility and accepts email only as an identifier", () => {
  assert.match(edge, /body\.identifier \?\? body\.studentId/);
  assert.match(edge, /STUDENT_ID_PATTERN/);
  assert.match(edge, /EMAIL_PATTERN/);
  assert.match(edge, /resolve_student_auth_email_by_google_identity/);
  assert.match(edge, /auth\.signInWithPassword\(\{ email: authEmail, password \}\)/);
  assert.match(edge, /data\.user\.id !== profile\.id/);
});

test("Google email resolution is limited to one verified Google identity belonging to a learner", () => {
  assert.match(migration, /i\.provider = 'google'/);
  assert.match(migration, /email_verified/);
  assert.match(migration, /verified_email/);
  assert.ok(migration.includes("coalesce(i.identity_data ->> 'email_verified', i.identity_data ->> 'verified_email', 'true')) = 'true'"));
  assert.match(migration, /p\.role = 'learner'/);
  assert.match(migration, /match_count = 1/);
  assert.match(migration, /u\.email_confirmed_at is not null/);
  assert.match(migration, /revoke all .* from anon/i);
  assert.match(migration, /revoke all .* from authenticated/i);
  assert.match(migration, /grant execute .* to service_role/i);
});

test("the existing sign-in protections and guardian checks remain in place", () => {
  assert.match(edge, /student_auth_attempts/);
  assert.match(edge, /byIdentifier\.count[\s\S]*>= 8/);
  assert.match(edge, /bySource\.count[\s\S]*>= 20/);
  assert.match(edge, /pending_guardian_verification/);
  assert.match(edge, /guardian_verification_pending: true/);
  assert.match(edge, /Cache-Control/);
  assert.match(edge, /!\["active", "pending_guardian_verification"\]\.includes\(profile\.account_status\)/);
});

test("unknown and unlinked emails use the same generic credential failure", () => {
  assert.match(edge, /Do not reveal whether an email is linked or an account exists/);
  assert.match(edge, /Student ID or linked Google email, or password, is incorrect/);
});


test("guardian-pending status is revealed only after the correct password is verified", () => {
  const passwordCheck = edge.indexOf("auth.auth.signInWithPassword(");
  const guardianResponse = edge.indexOf('profile.account_status === "pending_guardian_verification"', passwordCheck);
  assert.ok(passwordCheck >= 0 && guardianResponse > passwordCheck);
});
