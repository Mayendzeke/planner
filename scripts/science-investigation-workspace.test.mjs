import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/ScienceInvestigationLab.tsx", "utf8");
const subjectLabs = readFileSync("src/components/SubjectLabs.tsx", "utf8");

test("science investigation workspace covers four experimental areas", () => {
  for (const area of ["physics", "chemistry", "biology", "environment"]) assert.match(source, new RegExp(area));
  assert.match(source, /LabGraphSheet/);
  assert.match(source, /Observation table/);
  assert.match(source, /Your prediction/);
  assert.match(source, /Your conclusion/);
});

test("science observations save as private formative Lab attempts", () => {
  assert.match(source, /saveLabActivityAttempt/);
  assert.match(source, /assessmentType: "personal_practice"/);
  assert.match(source, /correct: null/);
  assert.match(source, /does not contribute to official marks/);
});

test("science investigation is only mounted within the existing Science Lab", () => {
  assert.match(subjectLabs, /ScienceInvestigationLab/);
  assert.match(subjectLabs, /activeLab\.key === "science"/);
});
