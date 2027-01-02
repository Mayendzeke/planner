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
  assert.match(app, /rpc\("claim_studyspace_daily_login_reward"\)/);
  assert.match(app, /dailyLoginRewardComplete/);
  assert.match(app, /setDailyLoginRewardOpen\(true\)/);
  assert.match(app, /setTimeout\(async \(\) =>/);
  assert.match(app, /\}, 350\)/);
  assert.match(app, /googlePromptScheduledUserRef\.current = null/);
});

test("the daily XP animation completes before the Google invitation can appear", () => {
  assert.match(app, /dailyLoginRewardOpen && !expiredAccess/);
  assert.match(app, /DAILY LOGIN REWARD/);
  assert.match(app, /dailyLoginRewardTotal\.toLocaleString\(\)/);
  assert.match(styles, /daily-login-reward-card/);
  assert.match(styles, /daily-reward-card-in/);
  assert.match(styles, /prefers-reduced-motion:reduce\)\{\.daily-login-reward-backdrop/);
});

test("the Google invitation is shown whenever personal Drive is not connected", () => {
  const driveHelper = read("src/lib/studentGoogleDrive.ts");
  assert.match(app, /driveStatus\?\.connection\?\.connection_status === "connected"/);
  assert.match(app, /setGoogleLinkPromptOpen\(true\)/);
  assert.match(app, /Finish later/);
  assert.match(driveHelper, /data\.user\.identities\?\.find\(identity => identity\.provider === "google"\)/);
  assert.match(driveHelper, /linkIdentity\(\{ provider: "google", options \}\)/);
  assert.match(driveHelper, /signInWithOAuth\(\{ provider: "google", options \}\)/);
  assert.match(driveHelper, /data\.user\.id !== expectedUserId/);
});
test("Google sign-in and account linking respect the production OAuth flag", () => {
  assert.match(access, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === "true"/);
  assert.match(access, /googleOAuthEnabled && \(mode === "signin" \|\| mode === "enrol"\)/);
  assert.match(security, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === "true"/);
  assert.match(security, /!required && googleOAuthEnabled/);
  assert.match(deploy, /VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED: \$\{\{ vars\.VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED \|\| 'true' \}\}/);
});

test("profile completion uses one shared calculation for dashboard and profile-save flows", () => {
  assert.match(app, /calculateProfileCompletion\(\s*profile,/);
  assert.match(app, /calculateProfileCompletion\(\s*next,/);
  assert.match(app, /nextCompletion\.percent === 100/);
  assert.match(app, /profileCompletion < 100 \|\| page === "Settings"/);
  assert.doesNotMatch(app, /profileRequirements = \[/);
});

test("the completion calculation accepts the learner's preferred name and only counts saved goals", () => {
  const completion = read("src/lib/profileCompletion.js");
  assert.match(completion, /value\(profile\?\.fullName\) \|\| value\(profile\?\.preferredName\)/);
  assert.match(completion, /goalDataSaved && value\(profile\?\.goals\)/);
  assert.match(completion, /goalDataSaved && Number\.isFinite\(targetMark\)/);
  assert.match(completion, /goalDataSaved && Number\.isFinite\(weeklyHours\)/);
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
  assert.match(app, /if \(nextCompletion\.percent === 100\)/);
});

test("the Google invitation is responsive and respects reduced motion", () => {
  assert.match(styles, /\.google-link-prompt-backdrop/);
  assert.match(styles, /\.google-link-prompt/);
  assert.match(styles, /@media\(max-width:520px\)\{\.google-link-prompt/);
  assert.match(styles, /prefers-reduced-motion:reduce\)\{\.google-link-prompt-backdrop/);
});


test("profile completion uses a guided three-step flow without removing the full profile editor", () => {
  assert.match(profileEditor, /guidedSetup\?: boolean/);
  assert.match(profileEditor, /Academic details/);
  assert.match(profileEditor, /Choose your subjects/);
  assert.match(profileEditor, /Set your study direction/);
  assert.match(profileEditor, /continueGuidedSetup/);
  assert.match(app, /guidedSetup=\{true\}/);
  assert.match(styles, /\.student-setup-dialog/);
  assert.match(styles, /\.profile-setup-step-list/);
});

test("the Google dialog explains learner-owned Drive storage and limited file scope", () => {
  assert.match(app, /Connect Google \+ personal Drive/);
  assert.match(app, /your own Google Drive/);
  assert.match(app, /cannot browse your whole Drive/);
  assert.match(app, /disconnect access in Account security/);
  assert.match(styles, /\.google-link-benefits/);
  const driveHelper = read("src/lib/studentGoogleDrive.ts");
  assert.match(driveHelper, /https:\/\/www\.googleapis\.com\/auth\/drive\.file/);
});
test("guided subject selection is searchable and announces the current selection count", () => {
  assert.match(profileEditor, /subjectSearch/);
  assert.match(profileEditor, /visibleSubjectEntries/);
  assert.match(profileEditor, /Search subjects or modules/);
  assert.match(profileEditor, /SELECTED/);
});
