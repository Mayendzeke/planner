import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/ChemistryPracticalLab.tsx", "utf8");
const subjectLabs = readFileSync("src/components/SubjectLabs.tsx", "utf8");

test("chemistry practical workspace covers dilution, acids, reaction rates and titration", () => {
  for (const activity of ["dilution", "acids", "rates", "titration"]) assert.match(source, new RegExp(activity));
  assert.match(source, /C₁V₁ = C₂V₂/);
  assert.match(source, /Selected mean titre/);
  assert.match(source, /relative rate/i);
  assert.match(source, /indicator/i);
});

test("chemistry practice is saved privately and never graded as official work", () => {
  assert.match(source, /saveLabActivityAttempt/);
  assert.match(source, /syncLabPracticeRecord/);
  assert.match(source, /assessmentType: "personal_practice"/);
  assert.match(source, /correct: null/);
  assert.match(source, /not official marks/);
});

test("chemistry practical workspace is restricted to learners with Chemistry access", () => {
  assert.match(subjectLabs, /ChemistryPracticalLab/);
  assert.match(subjectLabs, /activeLab\.scienceAreas\.includes\("chemistry"\)/);
});
