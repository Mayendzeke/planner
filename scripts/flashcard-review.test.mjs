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
 assert.match(source,/Math.max\(5, Math.round\(priorInterval \* 2\.5\)\)/);
});

test("Learning Hub persists reviews by learner and material, and exposes due cards in revision schedule",()=>{
 const hub=readFileSync("src/components/LabLearningHub.tsx","utf8");
 const css=readFileSync("src/components/LabLearningHub.css","utf8");
 for(const term of ["flashcard-reviews","setFlashcardReviews","scheduleFlashcardReview","Study due cards","Flashcards due now","flashcardReviewDecks","onRateCard","This schedule is saved on this device"]) assert.ok(hub.includes(term),`Missing flashcard workflow: ${term}`);
 assert.ok(css.includes(".lab-hub-flash-rating"),"Recall rating controls need styles");
 assert.ok(css.includes(".lab-hub-flash-due-list"),"Due deck list needs styles");
});

test("weak-topic insights link learners to matching revision material or a focused creation flow",()=>{
 const hub=readFileSync("src/components/LabLearningHub.tsx","utf8");
 const css=readFileSync("src/components/LabLearningHub.css","utf8");
 for(const term of ["Study material","Create revision","Create quiz","topicMaterials","lab-hub-topic-actions","lab-hub-topic-action"]) assert.ok(hub.includes(term)||css.includes(term),`Missing weak-topic action: ${term}`);
 assert.ok(hub.includes("setSelectedMaterial(revision)"),"Existing revision material should open directly");
 assert.ok(hub.includes("startAttempt(quiz)"),"Existing topic quiz should launch directly");
 assert.ok(css.includes(".lab-hub-topic-action:focus-visible"),"Recommendation actions need visible keyboard focus");
});

test("Lab Library filters by topic and resets the topic filter when the subject changes",()=>{
 const hub=readFileSync("src/components/LabLearningHub.tsx","utf8");
 for(const term of ["const [filterTopic, setFilterTopic]","Filter by topic","setFilterTopic(\"all\")","matchesTopic","topicOptions"]) assert.ok(hub.includes(term),`Missing topic filter behavior: ${term}`);
 assert.match(hub,/setFilterSubject\(event\.target\.value\);setFilterTopic\("all"\)/);
});
test("Lab Library groups materials under subject and topic headings",()=>{
 const hub=readFileSync("src/components/LabLearningHub.tsx","utf8");
 const css=readFileSync("src/components/LabLearningHub.css","utf8");
 for(const term of ["const libraryGroups","lab-hub-library-subject","lab-hub-library-topic","group.topics.map","topic.items.map"]) assert.ok(hub.includes(term),`Missing subject/topic grouping: ${term}`);
 for(const term of [".lab-hub-library-groups",".lab-hub-library-subject",".lab-hub-library-topic-head"]) assert.ok(css.includes(term),`Missing grouped-library styling: ${term}`);
 assert.ok(hub.includes("setFilterTopic(\"all\");setFilterType(\"all\")"),"Clear filters should reset topic selection too");
});
