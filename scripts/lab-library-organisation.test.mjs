import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync("src/components/LabLearningHub.tsx","utf8");
const css=readFileSync("src/components/LabLearningHub.css","utf8");
for(const [term,label] of [
 ["filterSubject","subject filter state"],["favouritesOnly","favourites filter state"],["sortOrder","library sort state"],
 ["Filter by subject","accessible subject filter"],["Filter by material type","accessible material type filter"],
 ["Newest first","newest-first sort"],["Oldest first","oldest-first sort"],["Title A–Z","alphabetical sort"],
 ["Clear filters","clear filters action"],["No matching materials","filtered empty state"],
 ["Progress by subject","subject progress breakdown"],["scoredAttempts","score-only analytics"]
]) assert.ok(source.includes(term),`Missing library organisation feature: ${label}`);
assert.ok(source.includes("librarySubjects"),"Subject list must include registered subjects");
assert.ok(source.includes("item.is_favourite"),"Favourite filter must use saved favourite state");
assert.ok(css.includes(".lab-hub-subject-progress"),"Subject progress styles missing");
assert.ok(css.includes("@media(max-width:620px)"),"Mobile layout styles missing");
console.log("Lab library organisation contract checks passed.");
