import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const migration = read("../supabase/migrations/20270102122000_student_personal_google_drive.sql");
const edge = read("../supabase/functions/student-google-drive/index.ts");
const helper = read("../src/lib/studentGoogleDrive.ts");
const storage = read("../src/components/StudentGoogleDriveStorage.tsx");
const security = read("../src/components/StudentAccountSecurity.tsx");
const app = read("../src/App.tsx");
const workflow = read("../.github/workflows/google-integration-checks.yml");

test("learner Drive access uses the narrow Drive file scope and offline authorization", () => {
  assert.match(helper, /openid email profile https:\/\/www\.googleapis\.com\/auth\/drive\.file/);
  assert.match(helper, /access_type:\s*"offline"/);
  assert.match(helper, /prompt:\s*"consent select_account"/);
  assert.match(helper, /include_granted_scopes:\s*"true"/);
  assert.doesNotMatch(helper, /https:\/\/www\.googleapis\.com\/auth\/drive"/);
  assert.match(edge, /const DRIVE_SCOPE = "https:\/\/www\.googleapis\.com\/auth\/drive\.file"/);
  assert.match(edge, /scopes\.includes\(DRIVE_SCOPE\)/);
});

test("the provider refresh token is handed directly to the trusted Edge Function", () => {
  assert.match(helper, /session\.provider_refresh_token/);
  assert.match(helper, /supabase\.functions\.invoke\("student-google-drive"/);
  assert.match(helper, /body:\s*\{ action: "connect", refreshToken \}/);
  assert.match(helper, /clearPending\(\)/);
  assert.doesNotMatch(helper, /localStorage\.setItem\([^\n]*refreshToken/i);
  assert.match(helper, /session\.user\.id !== expectedUserId/);
});

test("Drive tokens are isolated by learner and protected in Supabase Vault", () => {
  assert.match(migration, /student_google_drive_connections/);
  assert.match(migration, /'studyspace_student_google_drive_refresh_token_' \|\| p_learner_id::text/);
  assert.match(migration, /vault\.create_secret/);
  assert.match(migration, /vault\.update_secret/);
  assert.match(migration, /vault\.decrypted_secrets/);
  assert.match(migration, /student_get_google_drive_refresh_token/);
  assert.match(migration, /student_delete_google_drive_connection/);
  assert.match(migration, /current_setting\('request\.jwt\.claim\.role', true\) is distinct from 'service_role'/);
  assert.match(migration, /alter table public\.student_google_drive_connections enable row level security/i);
  assert.match(migration, /revoke all on table public\.student_google_drive_connections from public, anon, authenticated/i);
  assert.match(migration, /grant execute .* to service_role/i);
});

test("the Drive Edge Function authenticates each learner and checks the linked Google identity", () => {
  assert.match(edge, /auth\.getUser\(token\)/);
  assert.match(edge, /profile\.role !== "learner"/);
  assert.match(edge, /profile\.account_status !== "active"/);
  assert.match(edge, /user\.email_verified !== true/);
  assert.match(edge, /linkedEmail !== identity\.email\.trim\(\)\.toLowerCase\(\)/);
  assert.match(edge, /linkedSubject !== identity\.sub/);
  assert.match(edge, /eq\("learner_id", learnerId\)/);
});

test("each learner receives a private Study Space folder and usable file operations", () => {
  assert.match(edge, /name: "Study Space", mimeType: FOLDER_MIME/);
  assert.match(edge, /parents: \[row\.drive_folder_id\]/);
  assert.match(edge, /async function listFiles/);
  assert.match(edge, /async function upload/);
  assert.match(edge, /async function download/);
  assert.match(edge, /metadata\.parents\.includes\(row\.drive_folder_id\)/);
  assert.match(storage, /action: "upload"/);
  assert.match(storage, /action: "download"/);
  assert.match(storage, /action: "files"/);
});

test("disconnect revokes saved access without deleting learner Drive files", () => {
  assert.match(edge, /oauth2\.googleapis\.com\/revoke/);
  assert.match(edge, /student_delete_google_drive_connection/);
  assert.match(edge, /Files in your Google Drive were not deleted/);
  assert.match(storage, /Disconnect Google Drive from Study Space/);
});

test("the signup prompt and account security both lead to Drive connection", () => {
  assert.match(app, /Connect Google \+ personal Drive/);
  assert.match(app, /Connect Google \+ Drive/);
  assert.match(app, /completePendingGoogleDriveConnection/);
  assert.match(app, /driveStatus\?\.connection\?\.connection_status === "connected"/);
  assert.match(security, /StudentGoogleDriveStorage/);
  assert.match(storage, /Personal Google Drive/);
  assert.match(storage, /Connect Google \+ Drive/);
});

test("the integration workflow type-checks and tests the new Drive function", () => {
  assert.match(workflow, /supabase\/functions\/student-google-drive\/\*\*/);
  assert.match(workflow, /deno check supabase\/functions\/student-google-drive\/index\.ts/);
  assert.match(workflow, /student-google-drive\.test\.mjs/);
});
