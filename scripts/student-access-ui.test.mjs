import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const access = readFileSync("src/components/StudentAccess.tsx", "utf8");
const authCss = readFileSync("src/auth-experience.css", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const entry = readFileSync("src/main.tsx", "utf8");
const subscription = readFileSync("src/components/StudentSubscription.tsx", "utf8");

test("Student sign-in uses the Study Space wordmark and separate entry cards", () => {
  assert.match(access, /<strong>Study Space<\/strong>/);
  assert.match(access, /className="student-access-actions"/);
  assert.match(access, /className=\{"student-access-action"/);
  assert.match(access, /Already have a learner account/);
  assert.match(access, /New to Study Space/);
  assert.doesNotMatch(access, /YOUR STUDY SPACE|BookOpen|student-access-tabs/);
  assert.match(authCss, /\.student-access-actions\s*\{/);
  assert.match(authCss, /\.student-access-guidance-grid\s*\{/);
});

test("Student access guidance explains ID sign-in, public registration, trials and PIN renewal", () => {
  assert.match(access, /Student ID or linked Google email/);
  assert.match(access, /you need a Study Space password/);
  assert.match(access, /This is not your Google password/);
  assert.match(access, /Google email must already be linked to this Study Space account/);
  assert.match(access, /No enrolment PIN is needed/);
  assert.match(access, /30-day trial after activation/);
  assert.match(access, /guardian verification is approved/);
  assert.match(access, /one-time 8-digit access PIN issued for your Student ID/);
  assert.match(access, /saved work remains linked to your account/);
  assert.match(subscription, /redeem-access-pin/);
});

test("Authentication styling follows the base Student styles without displacing the depth layer", () => {
  const auth = entry.indexOf('import "./auth-experience.css";');
  const mobile = entry.indexOf('import "./mobile-experience-polish.css";');
  const depth = entry.indexOf('import "./depth-experience.css";');
  assert.ok(auth > mobile && auth < depth);
});

test("Student workspace brand labels use the spaced brand name", () => {
  assert.match(app, /className="brand-name">Study Space<\/span>/);
  assert.match(app, /STUDY SPACE <span className="footer-dot">/);
});
