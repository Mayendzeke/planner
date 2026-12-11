import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/StudentLibrary.tsx", "utf8");
for (const [term, label] of [
  ["filterTopic", "topic filter state"],
  ["topicsForFilter", "topics collected from teacher, personal and generated materials"],
  ["Filter by topic or chapter", "accessible topic filter"],
  ["topicValue].some", "topic-aware material search"],
  ["item.topic || \"\"", "teacher resource topic indexing"],
  ["pack.topic || \"\"", "study-pack topic indexing"],
  ["item.topic || \"\"", "personal material topic indexing"],
  ["Topic · {file.topic}", "teacher resource topic display"],
  ["{file.topic&&<span>{file.topic}</span>}", "personal resource topic display"],
]) assert.ok(source.includes(term), `Missing Student Library organisation feature: ${label}`);

assert.ok(source.includes('value="All">All topics</option>'), "Topic filter must have a valid all-topics value");
assert.ok(source.includes("filterSubject === \"All\" || subject === filterSubject"), "Subject filtering must remain available");
assert.ok(source.includes("filterTopic === \"All\" || topicValue.trim() === filterTopic"), "Topic filter must match exact topic metadata");
assert.ok(source.includes("matchesFilters(pack.content?.title || pack.subject_name + \" study pack\""), "Generated packs must use the same subject/topic search and filters");
console.log("Student Library subject, topic filtering and grouped browse checks passed.");

for (const [term, label] of [
  ["function groupBySubjectAndTopic", "subject/topic grouping helper"],
  ["teacherGroups = groupBySubjectAndTopic", "teacher resource grouping"],
  ["studyPackGroups = groupBySubjectAndTopic", "generated study-pack grouping"],
  ["personalGroups = groupBySubjectAndTopic", "personal resource grouping"],
  ["library-subject-topic-group", "grouped subject/topic container"],
  ["library-subject-topic-heading", "visible subject and topic headings"],
  ["group.items.map", "resources rendered within their group"],
]) assert.ok(source.includes(term), `Missing grouped Library browse feature: ${label}`);

const styles = readFileSync("src/styles.css", "utf8");
assert.ok(styles.includes(".library-subject-topic-group"), "Grouped library styles missing");
assert.ok(styles.includes("@media(max-width:620px){.library-subject-topic-group"), "Grouped library mobile styles missing");
