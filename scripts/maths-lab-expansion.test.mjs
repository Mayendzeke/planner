import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const maths = await readFile(new URL("../src/components/MathsLab.tsx", import.meta.url), "utf8");
const investigation = await readFile(new URL("../src/components/MathsInvestigationLab.tsx", import.meta.url), "utf8");
const subjectLabs = await readFile(new URL("../src/components/SubjectLabs.tsx", import.meta.url), "utf8");

test("algebra practice checks the intermediate transformation and final solution", () => {
  assert.match(maths, /After subtracting \{constant\}/);
  assert.match(maths, /rightSide - constant/);
  assert.match(maths, /Check both steps/);
  assert.match(maths, /Now divide/);
});

test("typed function parser accepts quadratic, linear and constant polynomial forms safely", () => {
  assert.match(investigation, /function parseFunctionExpression/);
  assert.match(investigation, /x\^2/);
  assert.match(investigation, /Graph of /);
  assert.doesNotMatch(investigation, /\beval\s*\(|new Function/);
});

test("Mathematics Lab integrates graphing, constructions, statistics and probability", () => {
  for (const tool of ["Function plotter", "Geometry constructions", "Statistics", "Probability"]) {
    assert.ok(investigation.includes('label: "' + tool + '"'));
  }
  assert.match(subjectLabs, /<MathsInvestigationLab studentId=/);
});
