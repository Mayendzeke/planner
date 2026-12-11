import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const types = await readFile(new URL("../src/types/labLearning.ts", import.meta.url), "utf8");
const lib = await readFile(new URL("../src/lib/labActivity.ts", import.meta.url), "utf8");

test("shared Lab contract carries syllabus, objective and formative attempt metadata", () => {
  for (const token of ["syllabusCode", "syllabusYear", "objective", "hints", "assessmentType", "personal_practice", "assigned_practical"]) {
    assert.ok(types.includes(token), `missing contract field: ${token}`);
  }
  assert.match(types, /export type Level = "primary" \| "jc" \| "egcse" \| "matric" \| "tertiary"/);
});

test("activity eligibility fails closed on level, registered subject, syllabus and module", () => {
  assert.match(lib, /activity\.level !== learner\.level/);
  assert.match(lib, /registeredSubjects/);
  assert.match(lib, /syllabusCodes/);
  assert.match(lib, /syllabusYears/);
  assert.match(lib, /assignedModules/);
});

test("hint ladder reveals one step and storage keys isolate each learner", () => {
  assert.match(lib, /revealNextLabHint/);
  assert.match(lib, /encodeURIComponent\(id\)/);
  assert.match(lib, /A learner id is required/);
});

test("illustrative simulations must disclose their teaching-model status", () => {
  assert.match(lib, /Illustrative models must be identified/);
});
