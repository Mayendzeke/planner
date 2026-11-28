import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const papers = readFileSync(new URL("../src/components/PastPaperLibrary.tsx", import.meta.url), "utf8");
const library = readFileSync(new URL("../src/components/StudentLibrary.tsx", import.meta.url), "utf8");
const cloudSync = readFileSync(new URL("../src/lib/cloudSync.ts", import.meta.url), "utf8");
const examsPage = readFileSync(new URL("../src/components/StudyExamsPage.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const toast = readFileSync(new URL("../src/components/DailyXpRewardToast.tsx", import.meta.url), "utf8");
const toastStyles = readFileSync(new URL("../src/components/DailyXpRewardToast.css", import.meta.url), "utf8");

test("students can browse approved assigned exam papers and open the PDF attempt workspace", () => {
  assert.match(examsPage, /PastPaperLibrary/);
  assert.match(papers, /studyspace_exam_papers/);
  assert.match(papers, /verification_status", "approved"/);
  assert.match(papers, /studyspace-exam-papers/);
  assert.match(papers, /PdfViewer/);
  assert.match(papers, /resourceKey=\{"exam-paper:"/);
  assert.match(papers, /studyspace_curriculum_offerings/);
  assert.match(papers, /ena\.gov\.sz\/library\/library\.php/);
  assert.match(papers, /library\.uneswa\.ac\.sz\/er\.html/);
  assert.match(papers, /library\.uneswa\.ac\.sz\/papers\.html/);
  assert.match(library, /metadata\?\.storage_bucket/);
  assert.match(cloudSync, /metadata\?\.storage_bucket/);
});

test("student top-bar search opens a cross-workspace finder", () => {
  assert.match(app, /aria-label="Search tasks and subjects across Study Space"/);
  assert.match(app, /globalSearchResults/);
  assert.match(app, /Search pages, subjects, tasks, materials or tests/);
  assert.match(app, /globalSearchMaterials/);
  assert.match(app, /resource_assignments/);
  assert.match(app, /exercise_assignments/);
  assert.match(app, /learning_resources/);
  assert.match(app, /exercise_sets/);
  assert.match(app, /eq\("created_by",authState.user.id\)/);
  assert.match(app, /studyspace_institutions/);
  assert.match(app, /studyspace_curriculum_offerings/);
  assert.match(app, /kind:"institution"/);
  assert.match(app, /kind:"curriculum"/);
  assert.match(app, /initialSearchTerm=\{librarySearchTerm\}/);
  assert.match(app, /openGlobalSearchResult/);
  assert.match(app, /event\.key==="\/"/);
  assert.match(styles, /\.global-search-dialog/);
});

test("student menu displays a copyable Student ID", () => {
  assert.match(app, /profile-student-number/);
  assert.match(app, /studentNumber/);
  assert.match(app, /copyStudentNumber/);
  assert.match(app, /navigator\.clipboard\?\.writeText/);
});

test("daily login reward is once-per-day server claimed and shown as an auto-dismissing StudySpace toast", () => {
  assert.match(app, /<DailyXpRewardToast learnerId=\{cloudUserId\}/);
  assert.match(toast, /claim_studyspace_daily_login_reward/);
  assert.match(toast, /awarded===true/);
  assert.match(toast, /setTimeout\(\(\)=>setReward\(null\),7200\)/);
  assert.match(toastStyles, /@keyframes daily-xp-arrive/);
  assert.match(toastStyles, /prefers-reduced-motion:reduce/);
});

test("Messages has a permanent mobile taskbar shortcut and MIΛ remains in the learner menu", () => {
  assert.match(app, /label: "Messages", page: "Messages" as Page/);
  assert.match(app, /names: \["Learning Studio", "MIΛ"/);
  assert.match(app, /className="mobile-bottom-nav"/);
});

test("the old persistent sidebar prompt is removed", () => {
  assert.doesNotMatch(app, /Keep showing up/);
});
