import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const access = read("src/components/StudentAccess.tsx");
const subscription = read("src/components/StudentSubscription.tsx");
const enrolment = read("supabase/functions/enrol-learner/index.ts");
const googleRegistration = read("supabase/functions/complete-google-student-registration/index.ts");
const terms = read("src/components/TermsAndConditions.tsx");
const app = read("src/App.tsx");

test("new terms v10 is current without forcing existing v8/v9 learners to re-accept", () => {
  assert.match(terms, /TERMS_VERSION = "2026-12-28-v10"/);
  assert.match(terms, /2026-11-09-v8/);
  assert.match(terms, /2026-11-24-v9/);
  assert.match(terms, /isAcceptedTermsVersion/);
  assert.match(app, /isAcceptedTermsVersion\(cachedAccess\.termsVersion\)/);
  assert.match(app, /isAcceptedTermsVersion\(data\.terms_version\)/);
});

test("new adult learner enrolment advertises the agreed thirty-day trial", () => {
  assert.match(enrolment, /accountStatus: "active",[\s\S]*trialHours: 720/);
  assert.match(enrolment, /2026-12-28-v10/);
  assert.match(googleRegistration, /trialHours: 720/);
  assert.match(googleRegistration, /30-day free trial has started/);
  assert.match(access, /30-day free trial/);
});

test("learners under 18 remain locked until guardian verification before trial activation", () => {
  assert.match(access, /under 18[\s\S]*trial does not begin until guardian verification is approved/);
  assert.match(terms, /free trial lasts 30 consecutive days/);
  assert.match(terms, /under 18[\s\S]*trial does not begin until guardian verification is completed and approved/);
});

test("the student reminder remains based on 24 hours before the actual expiry", () => {
  assert.match(terms, /reminder is shown when 24 hours remain/);
  assert.match(app, /trialExpiry - 24 \* 60 \* 60 \* 1000/);
  assert.doesNotMatch(app + terms + access, /trialStart \+ 6 \* 24|after 6 days|48-hour free trial|48 consecutive hours/i);
});

test("subscription screen calculates the duration from the learner’s recorded trial timestamps", () => {
  assert.match(subscription, /trialStartedAt/);
  assert.match(subscription, /trialDurationDays/);
  assert.doesNotMatch(access + terms + subscription, /48-hour free trial|48 consecutive hours/i);
});

test("paid subscription durations remain unchanged", () => {
  assert.match(subscription, /id: "weekly"[\s\S]*days: 7/);
  assert.match(subscription, /id: "two_weeks"[\s\S]*days: 14/);
  assert.match(subscription, /id: "monthly"[\s\S]*days: 28/);
});
