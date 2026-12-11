import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const source=readFileSync(new URL("../src/components/GeographyPracticalLab.tsx",import.meta.url),"utf8");
const integration=readFileSync(new URL("../src/components/SubjectLabs.tsx",import.meta.url),"utf8");
for(const phrase of ["Coordinates and grid references","Map scale and distance","Contour lines and relief","Climate graph interpretation","Population density and distribution"])assert.ok(source.includes(phrase),phrase);
for(const phrase of ["representative fraction","contour interval","Wettest month","Population density","synthetic","not represented as official Eswatini datasets","saveLabActivityAttempt","syncLabPracticeRecord","assessmentType:\"personal_practice\""])assert.ok(source.includes(phrase),phrase);
assert.ok(integration.includes("GeographyPracticalLab"));
assert.ok(integration.includes('<GeographyPracticalLab studentId={studentId}/>'));
console.log("Geography practical workspace contract checks passed.");
