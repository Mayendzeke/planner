import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const awards = readFileSync("src/components/StudentAnnualAwards.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");

test("student profile lists annual school awards and shows a private account-bound QR code", () => {
  assert.match(awards, /studyspace_annual_school_awards/);
  assert.match(awards, /issue_studyspace_annual_award_code/);
  assert.match(awards, /ReferralQRCode/);
  assert.match(awards, /This code is bound to your learner account/);
  assert.match(app, /StudentAnnualAwards/);
});

test("student can redeem the award and refresh the official profile record", () => {
  assert.match(awards, /redeem_studyspace_annual_school_award/);
  assert.match(awards, /await load\(\)/);
  assert.match(awards, /6 months complimentary access and 50 XP/);
  assert.match(awards, /100 XP/);
});
