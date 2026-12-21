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

test("students can browse approved papers by selected subject and answer in the in-app assessment player", () => {
  assert.match(examsPage, /<PastPaperLibrary subjects=\{subjects\} curriculum=\{curriculum\} educationLevel=\{educationLevel\} \/>/);
  assert.match(papers, /studyspace_exam_papers/);
  assert.match(papers, /verification_status", "approved"/);
  assert.match(papers, /paper_kind", "past_examination"/);
  assert.match(papers, /assignmentType="past_paper"/);
  assert.match(papers, /MINIMUM_OFFICIAL_PAPERS = 4/);
  assert.doesNotMatch(papers, /PdfViewer|window\.open/);
  assert.match(papers, /PAPER_SOURCES/);
  assert.match(papers, /target="_blank"/);
  assert.match(papers, /Select a paper below to open its questions in the Study Space answer workspace/);
  assert.match(library, /metadata\?\.storage_bucket/);
  assert.match(cloudSync, /metadata\?\.storage_bucket/);
});

test("student drawer search opens a cross-workspace finder without adding top-bar clutter", () => {
  assert.match(app, /className="nav-item student-sidebar-search" aria-label="Search Study Space"/);
  assert.doesNotMatch(app, /aria-label="Search tasks and subjects across Study Space"/);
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

test("Messages remains in the full learner drawer while the mobile dock prioritises core destinations", () => {
  assert.match(app, /name: "Messages", icon: MessageCircle/);
  assert.match(app, /label: "CONNECT", names: \[[^\]]*"Messages"/);
  assert.match(app, /names: \["Learning Studio", "MIΛ"/);
  assert.match(app, /className="mobile-bottom-nav"/);
  assert.doesNotMatch(app, /label: "Messages", page: "Messages" as Page/);
});

test("the old persistent sidebar prompt is removed", () => {
  assert.doesNotMatch(app, /Keep showing up/);
});
