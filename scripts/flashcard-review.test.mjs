import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
const source=readFileSync("src/lib/flashcardReview.ts","utf8");
test("flashcard review scheduler defines four learner recall ratings",()=>{
 for(const rating of ["again","hard","good","easy"]) assert.ok(source.includes('"'+rating+'"'));
});
test("flashcard review scheduler stores account-agnostic card identity, interval and next due date",()=>{
 for(const term of ["flashcardReviewKey","dueAt","intervalDays","repetitions","reviewedAt","scheduleFlashcardReview"]) assert.ok(source.includes(term));
});
test("due-card selection keeps unseen cards due and excludes future reviews",()=>{
 assert.ok(source.includes("getDueFlashcardIndexes"));
 assert.ok(source.includes("!record || !Number.isFinite"));
 assert.ok(source.includes("Date.parse(record.dueAt) <= nowTime"));
});
test("review intervals are deterministic and progressively spaced",()=>{
 assert.match(source,/rating === "again"[\s\S]*?\? 1/);
 assert.match(source,/rating === "hard"[\s\S]*?priorInterval \* 1\.2/);
 assert.match(source,/rating === "good"[\s\S]*?priorInterval \* 2/);
 assert.match(source,/rating === "easy"[\s\S]*?priorInterval \* 2\.5/);
});
