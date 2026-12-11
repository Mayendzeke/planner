import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync("src/components/AdditionalMaths519Lab.tsx", "utf8");
const subjectLabs = readFileSync("src/components/SubjectLabs.tsx", "utf8");

test("JC Additional Maths 519 provides all eight outline topic groups", () => {
  for (const topic of ["trigonometry", "vectors", "algebra", "functions", "quadratic", "matrices", "statistics", "probability"]) {
    assert.match(component, new RegExp(topic, "i"));
  }
  assert.equal((component.match(/syllabusCode: "519"/g) ?? []).length, 8);
  assert.equal((component.match(/level: "jc"/g) ?? []).length, 8);
});

test("519 practice uses the shared saved attempt runner and stays formative", () => {
  assert.match(component, /LabActivityRunner/);
  assert.match(component, /assessmentType="personal_practice"/);
  assert.match(component, /not a claim of complete or independently verified/);
});

test("519 tool is gated to a registered 519 subject", () => {
  assert.match(subjectLabs, /AdditionalMaths519Lab/);
  assert.ok(subjectLabs.includes(String.raw`/\b519\b/`));
  assert.ok(subjectLabs.includes(String.raw`/additional\s+maths|additional\s+mathematics/i`));
});
