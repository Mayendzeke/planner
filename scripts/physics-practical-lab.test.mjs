import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/PhysicsPracticalLab.tsx", "utf8");
const subjectLabs = readFileSync("src/components/SubjectLabs.tsx", "utf8");

test("physics practical workspace covers circuits, motion, forces, waves and Ohm's law", () => {
  for (const activity of ["ohms-law", "circuits", "motion", "forces", "waves"]) assert.match(source, new RegExp(activity));
  for (const formula of ["V = IR", "R(series) = R₁ + R₂", "W = mg", "v = fλ"]) assert.ok(source.includes(formula));
  assert.match(source, /Average speed/);
});

test("physics attempts use learner-scoped offline persistence and formative cloud sync", () => {
  assert.match(source, /saveLabActivityAttempt/);
  assert.match(source, /listPendingLabActivityAttempts/);
  assert.match(source, /syncLabPracticeRecord/);
  assert.match(source, /assessmentType: "personal_practice"/);
  assert.match(source, /correct: null/);
  assert.match(source, /not official marks/);
});

test("physics workspace is restricted to learners with Physics access", () => {
  assert.match(subjectLabs, /PhysicsPracticalLab/);
  assert.match(subjectLabs, /activeLab\.scienceAreas\.includes\("physics"\)/);
});
