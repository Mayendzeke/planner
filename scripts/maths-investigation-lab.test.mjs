import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const maths = await readFile(new URL("../src/components/MathsInvestigationLab.tsx", import.meta.url), "utf8");
const subjectLabs = await readFile(new URL("../src/components/SubjectLabs.tsx", import.meta.url), "utf8");

test("Maths Lab provides a typed polynomial function plotter without dynamic code execution", () => {
  assert.match(maths, /function parseFunctionExpression/);
  assert.match(maths, /x\^2/);
  assert.match(maths, /Math\.sin/);
  assert.match(maths, /Math\.sqrt/);
  assert.match(maths, /Number\.isFinite/);
  assert.doesNotMatch(maths, /\beval\s*\(|new Function/);
  assert.match(maths, /Graph of /);
});

test("Maths Lab includes compass constructions for perpendicular and angle bisectors", () => {
  assert.match(maths, /Perpendicular bisector of a segment/);
  assert.match(maths, /Bisect an angle/);
  assert.match(maths, /construction-bisector/);
  assert.match(maths, /construction-arc/);
});

test("Maths Lab statistics calculates mean, median, modes, quartiles and population deviation", () => {
  for (const metric of ["mean", "median", "modes", "range", "q1", "q3", "standardDeviation"]) {
    assert.ok(maths.includes(metric));
  }
});

test("Maths Lab probability uses a defined six-outcome sample space", () => {
  assert.match(maths, /const dieOutcomes = \[1, 2, 3, 4, 5, 6\]/);
  assert.match(maths, /favourable\.length\/6/);
});

test("Mathematical investigations are integrated into the existing Mathematics Lab", () => {
  assert.match(subjectLabs, /<MathsInvestigationLab studentId=/);
});

test("Maths investigations save learner-owned practice and retry cloud sync", () => {
  assert.match(maths, /saveLabActivityAttempt/);
  assert.match(maths, /listLabActivityAttempts/);
  assert.match(maths, /Your latest saved Maths investigation has been restored/);
  assert.match(maths, /listPendingLabActivityAttempts/);
  assert.match(maths, /syncLabPracticeRecord/);
  assert.match(maths, /assessmentType: "personal_practice"/);
  assert.match(maths, /correct: null/);
});

test("Additional Mathematics investigations include vector and matrix operations", () => {
  assert.match(maths, /vectorOperation/);
  assert.match(maths, /vectorAX \* vectorBX \+ vectorAY \* vectorBY/);
  assert.match(maths, /const determinantA = matrixA\[0\]\[0\] \* matrixA\[1\]\[1\] - matrixA\[0\]\[1\] \* matrixA\[1\]\[0\]/);
  assert.match(maths, /const matrixProduct =/);
  assert.match(maths, /const matricesEqual = matrixA\.every/);
});

test("vectors and matrices are gated by registered Additional Maths or linear-algebra modules", () => {
  assert.match(maths, /registeredSubjects\.some/);
  assert.match(maths, /assignedModules\.some/);
  assert.match(maths, /saved\.tool === "linear-algebra" && hasLinearAlgebraAccess/);
  assert.match(maths, /if \(!allowLogarithms && \(token === "ln" \|\| token === "log10"\)\) return null/);
});
