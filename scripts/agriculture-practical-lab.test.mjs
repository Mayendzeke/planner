import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const source=readFileSync(new URL("../src/components/AgriculturePracticalLab.tsx",import.meta.url),"utf8");
const integration=readFileSync(new URL("../src/components/SubjectLabs.tsx",import.meta.url),"utf8");
for(const phrase of ["Soil condition assessment","Crop calendar and planning","Seed germination investigation","Livestock production records","Farm budget and gross margin"])assert.ok(source.includes(phrase),phrase);
for(const phrase of ["pH","Germination percentage","feed requirement","gross margin","synthetic","qualified agricultural guidance","saveLabActivityAttempt","syncLabPracticeRecord","assessmentType:\"personal_practice\""])assert.ok(source.includes(phrase),phrase);
assert.ok(integration.includes("AgriculturePracticalLab"));
assert.ok(integration.includes('<AgriculturePracticalLab studentId={studentId}/>'));
console.log("Agriculture practical workspace contract checks passed.");
