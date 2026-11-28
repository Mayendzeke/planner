import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const app = read("src/App.tsx");
const access = read("src/components/StudentAccess.tsx");
const security = read("src/components/StudentAccountSecurity.tsx");
const profileEditor = read("src/components/StudentProfileEditor.tsx");
const styles = read("src/styles.css");
const deploy = read(".github/workflows/deploy.yml");

test("the Google invitation is feature-gated and waits for a hydrated learner workspace", () => {
  assert.match(app, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === "true"/);
  assert.match(app, /profileProgressReady/);
  assert.match(app, /splashElapsed/);
  assert.match(app, /profileSetupPromptOpen/);
  assert.match(app, /setTimeout\(async \(\) =>/);
  assert.match(app, /\}, 3200\)/);
});

test("the Google invitation is shown only when the signed-in account has no Google identity", () => {
  assert.match(app, /identities\?\.some\(identity => identity\.provider === "google"\)/);
  assert.match(app, /setGoogleLinkPromptOpen\(true\)/);
  assert.match(app, /Maybe later/);
  assert.match(app, /linkIdentity\(\{/);
  assert.match(app, /current\.user\.id !== cloudUserId/);
});

test("Google sign-in and account linking stay hidden until OAuth is enabled", () => {
  assert.match(access, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === "true"/);
  assert.match(access, /mode === "signin" && googleOAuthEnabled/);
  assert.match(security, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === "true"/);
  assert.match(security, /!required && googleOAuthEnabled/);
  assert.match(deploy, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED: \$\{\{ vars\.VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED \|\| 'false' \}\}/);
});

test("profile completion includes the required identity, academic and saved study-plan fields", () => {
  assert.match(app, /profile\?\.sex === "male" \|\| profile\?\.sex === "female"/);
  assert.match(app, /profile\?\.academicYear\?\.trim\(\)/);
  assert.match(app, /profileGoalDataSaved && Boolean\(profile\?\.goals\?\.trim\(\)\)/);
  assert.match(app, /profileGoalDataSaved && Number\.isFinite\(profileTargetMark\)/);
  assert.match(app, /profileGoalDataSaved && Number\.isFinite\(profileWeeklyHours\)/);
  assert.match(app, /profileGoalDataSaved && Boolean\(profile\?\.preferredDays\?\.length\)/);
  assert.doesNotMatch(app, /profileProgressGraceUserId/);
});

test("a completed profile summary is hidden outside Settings and remains reviewable in Settings", () => {
  assert.match(app, /profileCompletion < 100 \|\| page === "Settings"/);
  assert.match(app, /profileCompletion === 100 && page === "Settings"/);
  assert.match(app, /Review profile/);
});

test("one-time identity entry does not falsely mark study-plan preferences as saved", () => {
  assert.match(profileEditor, /onSaved\(next, true\)/);
  assert.match(profileEditor, /onSaved\(next\);/);
  assert.match(app, /onSaved=\{\(next, planSaved\) =>/);
  assert.match(app, /if \(planSaved\) setProfileGoalDataSaved\(true\)/);
  assert.match(app, /if \(planSaved && Math\.round\(nextRequirements/);
});

test("the Google invitation is responsive and respects reduced motion", () => {
  assert.match(styles, /\.google-link-prompt-backdrop/);
  assert.match(styles, /\.google-link-prompt/);
  assert.match(styles, /@media\(max-width:520px\)\{\.google-link-prompt/);
  assert.match(styles, /prefers-reduced-motion:reduce\)\{\.google-link-prompt-backdrop/);
});
