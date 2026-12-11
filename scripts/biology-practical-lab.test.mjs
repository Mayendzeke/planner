import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/BiologyPracticalLab.tsx", "utf8");
const subjectLabs = readFileSync("src/components/SubjectLabs.tsx", "utf8");

test("biology practical workspace includes microscopy, cells, ecology and energy transfer", () => {
  for (const activity of ["microscopy", "cells", "ecology", "energy"]) assert.match(source, new RegExp(activity));
  assert.match(source, /Total magnification/);
  assert.match(source, /Estimated density/);
  assert.match(source, /Energy transferred/);
});

test("biology practical attempts are private, formative and sync through existing lab history", () => {
  assert.match(source, /saveLabActivityAttempt/);
  assert.match(source, /syncLabPracticeRecord/);
  assert.match(source, /assessmentType: "personal_practice"/);
  assert.match(source, /correct: null/);
  assert.match(source, /not official marks/);
});

test("biology practical workspace is only mounted for registered biology access", () => {
  assert.match(subjectLabs, /BiologyPracticalLab/);
  assert.match(subjectLabs, /activeLab\.scienceAreas\.includes\("biology"\)/);
});
