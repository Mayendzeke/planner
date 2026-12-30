import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/games/GamesHub.tsx", import.meta.url), "utf8");

assert.match(source, /ageOnEswatiniDate/);
assert.match(source, /profileAge !== null && profileAge < 9/);
assert.match(source, /minimum player age is 9; there is no upper-age limit/);
assert.match(source, /Educational game challenges start at age 9/);
assert.match(source, /availabilityStatus === "error"/);
assert.match(source, /Retry check/);
assert.match(source, /hasVerified = typeof navigator !== "undefined" && navigator.onLine && availabilityStatus === "ready"/);
assert.match(source, /window\.addEventListener\("online", loadAvailability\)/);

console.log("Age-matched game availability and failure-state checks passed.");
