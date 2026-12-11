import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync("src/components/EnvironmentalPracticalLab.tsx","utf8");
const integration=readFileSync("src/components/SubjectLabs.tsx","utf8");
test("environment workspace covers biodiversity, water quality, pollution and quadrat sampling",()=>{for(const key of ["biodiversity","water","pollution","sampling"])assert.match(source,new RegExp(key));for(const term of ["species richness","turbidity","Dissolved oxygen","quadrats"])assert.ok(source.toLowerCase().includes(term.toLowerCase()));});
test("environment data is disclosed as synthetic and fieldwork is safety-bounded",()=>{assert.match(source,/synthetic|simulated|fictional/i);assert.match(source,/Never taste or handle unknown water/);assert.match(source,/risk assessment/);});
test("environment attempts remain private formative records with offline sync",()=>{assert.match(source,/saveLabActivityAttempt/);assert.match(source,/listPendingLabActivityAttempts/);assert.match(source,/syncLabPracticeRecord/);assert.match(source,/assessmentType:"personal_practice"/);assert.match(source,/correct:null/);});
test("environment workspace is integrated for learners with environment lab access",()=>{assert.match(integration,/EnvironmentalPracticalLab/);assert.match(integration,/scienceAreas\.includes\("environment"\)/);});
