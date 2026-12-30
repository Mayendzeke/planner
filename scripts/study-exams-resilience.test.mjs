import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const app = read("src/App.tsx");
const page = read("src/components/StudyExamsPage.tsx");
const boundary = read("src/components/StudyExamsErrorBoundary.tsx");
const assigned = read("src/components/AssignedAssessments.tsx");
const homework = read("src/components/SchoolHomeworkHelp.tsx");
const styles = read("src/components/StudyExamsPage.css");
const backend = read("supabase/functions/mia-assistant/index.ts");
const miaChat = read("src/components/MiaChat.tsx");
const studio = read("src/components/LearningStudio.tsx");

test("Study & Exams is isolated behind a recovery boundary", () => {
  assert.match(app, /StudyExamsErrorBoundary><StudyExamsPage subjects=\{subjects\} curriculum=\{profile\?\.curriculum \|\| ""\} educationLevel=\{profile\?\.level \|\| ""\}\/>/);
  assert.match(app, /lazy\(\(\) => recoverableLazyImport\(\(\) => import\("\.\/components\/StudyExamsPage"\)/);
  assert.match(page, /import \{ StudyExamsErrorBoundary \} from "\.\/StudyExamsErrorBoundary"/);
  assert.match(boundary, /componentDidCatch/);
  assert.match(boundary, /getDerivedStateFromError/);
  assert.match(boundary, /Try again/);
  assert.match(boundary, /Reload StudySpace/);
});

test("Assessment workspace separates central practice, teacher assignments and school help", () => {
  for (const tab of ['"practice"', '"assigned"', '"help"']) assert.ok(page.includes(tab), "Missing assessment tab: " + tab);
  assert.match(page, /role="tablist"/);
  assert.match(page, /role="tabpanel"/);
  assert.match(page, /PracticeRequestBuilder/);
  assert.doesNotMatch(page, /WeeklyTest|Generate with MIΛ/);
  assert.match(page, /<AssignedAssessments assignmentType="non_practice" \/>/);
  assert.match(page, /<SchoolHomeworkHelp \/>/);
});

test("Teacher assignments are mounted once, not duplicated inside the practice panel", () => {
  assert.match(page, /activeTab === "assigned" && <AssignedAssessments assignmentType="non_practice" \/>/);
  assert.match(page, /<AssignedAssessments assignmentType="practice" refreshKey=\{practiceRefreshKey\} \/>/);
  assert.match(assigned, /refreshInFlight/);
  assert.match(assigned, /hasLoadedOnce/);
  assert.match(assigned, /Try again/);
});

test("Teacher homework loading failures are converted into a visible error state", () => {
  assert.match(homework, /catch\(reason\)/);
  assert.match(homework, /finally\{setLoading\(false\);?\}/);
  assert.match(homework, /role="alert"/);
});

test("Assessment tabs provide single-tab-stop keyboard navigation", () => {
  assert.match(page, /tabIndex=\{selected \? 0 : -1\}/);
  assert.match(page, /ArrowRight/);
  assert.match(page, /ArrowLeft/);
  assert.match(page, /ArrowDown/);
  assert.match(page, /ArrowUp/);
  assert.match(page, /event\.key === "Home"/);
  assert.match(page, /event\.key === "End"/);
  assert.match(page, /\.focus\(\)/);
});

test("Assessment workspace provides responsive, keyboard-visible tab controls", () => {
  assert.match(styles, /\.study-exams-tab:focus-visible/);
  assert.match(styles, /@media\(max-width:620px\)/);
  assert.match(styles, /grid-template-columns:1fr/);
});

test("Student practice and scheduled assessments run through the central Study & Exams workflow", () => {
  const builder = read("src/components/PracticeRequestBuilder.tsx");
  const programme = read("src/components/AssessmentProgramme.tsx");
  assert.match(builder, /functions\.invoke\("assessment-scheduler"/);
  assert.match(builder, /action:\s*"request_practice"/);
  assert.match(builder, /learner_practice_requests/);
  assert.match(programme, /prepareAssessmentProgramme/);
  assert.match(programme, /assessment_schedule_items/);
  assert.match(page, /PracticeRequestBuilder/);
  assert.match(page, /central assessment engine/);
  assert.match(assigned, /student_assessment_activity/);
});

test("MIΛ is conversational and redirects formal assessment requests to Study & Exams", () => {
  assert.match(backend, /MIΛ is a conversational learning companion, not an assessment generator/);
  assert.match(backend, /body\.action === "generate_topic_test"/);
  assert.match(backend, /return json\(410/);
  assert.doesNotMatch(backend, /if \(action === "generate_topic_test"\)/);
  assert.doesNotMatch(backend, /learner-facing educational assessment generator/);
  assert.match(miaChat, /id: "practice", title: "Practice a topic"/);
  assert.match(miaChat, /Do not create a quiz or test inside this MIΛ chat/);
  assert.match(miaChat, /Study & Exams > Practice & exams/);
  assert.match(studio, /Create a saved assessment/);
  assert.doesNotMatch(studio, /Create five adaptive practice questions/);
});

test("Student assessment work is independent of MIΛ chat history", () => {
  assert.match(page, /Practice & exams/);
  assert.match(page, /assessment engine/);
  assert.match(assigned, /student_assessment_activity/);
  assert.match(assigned, /syncActivity/);
});
