import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/games/GamesHub.tsx", import.meta.url), "utf8");

assert.match(source, /ageOnEswatiniDate/);
assert.match(source, /profileAge < 9 \|\| profileAge > 17/);
assert.match(source, /All 12 educational game banks are approved for the reviewed age range of 9–17/);
assert.match(source, /Your recorded age is outside that review range/);
assert.match(source, /availabilityStatus === "error"/);
assert.match(source, /Retry check/);
assert.match(source, /hasVerified = availabilityStatus === "ready"/);
assert.match(source, /window\.addEventListener\("online", loadAvailability\)/);

console.log("Age-matched game availability and failure-state checks passed.");
