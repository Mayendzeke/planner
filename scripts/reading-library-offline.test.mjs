import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/ReadingLibrary.tsx", "utf8");

test("student reading room requests visible catalogue entries and uses an account-scoped offline cache", () => {
  assert.match(source, /\.or\('status\.eq\.published,catalog_visible\.eq\.true'\)/);
  assert.match(source, /status:'draft'\|'published'/);
  assert.match(source, /listOfflineReadingBooks<Book>\(userId\)/);
  assert.match(source, /savedBooks\.map\(item=>item\.book\)/);
  assert.doesNotMatch(source, /writeCache\(/);
  assert.doesNotMatch(source, /studyspace-reading-cache-v1/);
  assert.match(source, /studyspace:reading-progress:/);
  assert.match(source, /setOfflineBookIds\(savedBooks\.map\(item=>item\.bookId\)\)/);
});

test("reading progress is isolated by book and synchronises through the learner's authenticated session", () => {
  assert.match(source, /Record<string,Progress>/);
  assert.match(source, /learner_id:owner,book_id:bookId/);
  assert.match(source, /onConflict:'learner_id,book_id'/);
  assert.match(source, /window\.addEventListener\('online'/);
});

test("a failed cloud progress read never masquerades as an empty record or triggers stale local upserts", () => {
  assert.match(source, /data:cloudRows,error:progressError/);
  assert.match(source, /if\(progressError\)\{/);
  assert.match(source, /Do not treat a failed progress read as an empty cloud record/);
  assert.match(source, /if\(pending\.length&&navigator\.onLine\)/);
  assert.match(source, /setNotice\('Library loaded\. Your progress could not be checked with the server/);
  assert.match(source, /progressSyncBlocked,setProgressSyncBlocked/);
  assert.match(source, /!navigator\.onLine\|\|progressSyncBlocked/);
  assert.match(source, /Cloud sync will resume after the server progress check succeeds/);
});


test("reading position is stored locally per learner, book and chapter without changing cloud progress", () => {
  assert.match(source, /readingPositionKey=\(owner:string,bookId:string,chapter:number\)=>'studyspace:reading-position:'/);
  assert.match(source, /readingPositionKey\(owner,active\.id,chapterNumber\)/);
  assert.match(source, /localStorage\.setItem\(key,String\(Math\.max\(0,Math\.round\(window\.scrollY\)\)\)\)/);
  assert.match(source, /window\.scrollTo\(0,savedPosition\)/);
  assert.match(source, /window\.addEventListener\('scroll',handleScroll,\{passive:true\}\)/);
  assert.match(source, /window\.removeEventListener\('scroll',handleScroll\)/);
  assert.match(source, /\[active\?\.id,chapterNumber,owner\]\)/);
  assert.match(source, /studyspace_book_progress/);
});


test("teacher resource downloads use the resource's configured storage bucket", () => {
  const library = readFileSync("src/components/StudentLibrary.tsx", "utf8");
  assert.match(library, /resource\.metadata\?\.storage_bucket \|\| "studyspace-resources"/);
  assert.match(library, /storage\.from\(bucket\)\.createSignedUrl\(resource\.storage_path, 120\)/);
  assert.match(library, /fetch\(signedData\.signedUrl, \{ signal \}\)/);
  assert.match(library, /response\.body\.getReader\(\)/);
  assert.match(library, /await plannerDb\.teacherResources\.put/);
  assert.match(library, /async function getTeacherResourceFile/);
});

test("PDF reading position resumes locally per learner and resource after document and workspace restoration", () => {
  const pdf = readFileSync("src/components/PdfViewer.tsx", "utf8");
  assert.match(pdf, /studyspace:pdf-page:/);
  assert.match(pdf, /\(learnerId \|\| "guest"\) \+ ":" \+ resourceKey/);
  assert.match(pdf, /!documentProxy \|\| loading \|\| pageCount < 1 \|\| !workspaceReady/);
  assert.match(pdf, /restoredPdfPositionRef\.current === restoreKey/);
  assert.match(pdf, /Math\.max\(1, Math\.min\(pageCount, Math\.round\(parsed\)\)\)/);
  assert.match(pdf, /if \(!pdfPositionReady \|\| !pageCount\) return/);
  assert.match(pdf, /setPdfPositionReady\(false\)/);
  assert.match(pdf, /annotations,form_values,submitted,updated_at/);
  assert.doesNotMatch(pdf, /student_document_work.*current_page/s);
});

test("books are saved only by explicit learner action and stored in an account-partitioned offline store", () => {
  assert.match(source, /saveOfflineReadingBook\(owner,book\)/);
  assert.match(source, /Save offline/);
  assert.match(source, /offlineBookIds\.includes\(book\.id\)/);
  assert.match(source, /!navigator\.onLine\|\|savingBookId/);
  const store = readFileSync("src/lib/readingOfflineStore.ts", "utf8");
  assert.match(store, /keyPath: \["ownerId", "bookId"\]/);
  assert.match(store, /ownerId, bookId: book\.id/);
  assert.match(store, /createIndex\("ownerId", "ownerId"/);
  assert.ok(store.includes('index("ownerId").getAll(ownerId)'));
  assert.match(store, /removeOfflineReadingBook/);
});

test("offline book removal is separate from cloud books and reading progress", () => {
  const manager = readFileSync("src/components/OfflineContentManager.tsx", "utf8");
  assert.match(manager, /removeOfflineReadingBook\(ownerId, item\.bookId\)/);
  assert.match(manager, /Your cloud book and reading progress will not be deleted/);
  assert.match(manager, /Books saved for offline reading/);
  assert.match(source, /studyspace:reading-progress:/);
  assert.match(source, /studyspace_book_progress/);
});


test("offline reading keeps comprehension marking online and excludes answer keys from the downloaded book projection", () => {
  assert.match(source, /if\(!client\|\|!owner\|\|!navigator\.onLine\)\{setNotice\('Connect to the internet to submit and mark this comprehension activity\.'/);
  assert.match(source, /submit_studyspace_book_answer/);
  const projection = source.match(/\.select\('([^']*studyspace_book_chapter_questions[^']*)'\)/)?.[1] || "";
  assert.ok(projection.includes("prompt"));
  assert.ok(projection.includes("options"));
  assert.ok(!projection.includes("correct_answer"));
  assert.ok(!projection.includes("answer_key"));
  assert.ok(!projection.includes("explanation"));
});

test("signing out clears the previous learner's in-memory reading catalogue and offline book index", () => {
  assert.match(source, /if\(!userId\)\{setOwner\(''\);setBooks\(\[\]\);setActive\(null\);setProgressByBook\(\{\}\);setOfflineBookIds\(\[\]\)/);
});

test("a failed authentication-session lookup clears prior learner state and ends loading", () => {
  assert.match(source, /const \{data:sessionData,error:sessionError\}=await client\.auth\.getSession\(\)/);
  assert.match(source, /if\(sessionError\)throw sessionError/);
  assert.match(source, /A failed session lookup must not leave the previous learner's library/);
  assert.match(source, /setNotice\('Your sign-in could not be checked\. Reconnect and sign in again to open your reading library\.'\)/);
  assert.match(source, /setLoading\(false\)/);
});

test("reading library clears account data immediately on sign-out and reloads after a new sign-in", () => {
  assert.match(source, /client\.auth\.onAuthStateChange\(\(event,session\)=>\{/);
  assert.match(source, /event==='SIGNED_OUT'\|\|\(event==='SIGNED_IN'&&session\)/);
  assert.match(source, /setOwner\(''\);setBooks\(\[\]\);setActive\(null\);setProgressByBook\(\{\}\);setOfflineBookIds\(\[\]\);setFavourites\(\[\]\)/);
  assert.match(source, /if\(event==='SIGNED_IN'\)window\.setTimeout\(\(\)=>\{void load\(\)\},0\)/);
  assert.match(source, /return \(\)=>subscription\.unsubscribe\(\)/);
});
