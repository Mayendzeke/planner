import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const provider = read("supabase/functions/mia-assistant/provider.ts");
const endpoint = read("supabase/functions/mia-assistant/index.ts");
const chat = read("src/components/MiaChat.tsx");
const app = read("src/App.tsx");
const exams = read("src/components/StudyExamsPage.tsx");

test("Student MIΛ uses shorter response budgets for ordinary chats and preserves time for attachments", () => {
  assert.ok(provider.includes("timeoutMs?: number"));
  assert.ok(provider.includes("AbortSignal.timeout(options.timeoutMs)"));
  assert.ok(endpoint.includes("? 28_000 : 18_000"));
  assert.ok(chat.includes("uploaded?.data ? 70_000 : 50_000"));
});

test("Student MIΛ loads document parsers only when an attachment needs them", () => {
  assert.ok(!chat.includes('from "pdfjs-dist"'));
  assert.ok(!chat.includes('from "fflate"'));
  assert.ok(chat.includes('await import("pdfjs-dist")'));
  assert.ok(chat.includes('await import("fflate")'));
});

test("Student startup defers onboarding, registration and heavy assessment workspaces", () => {
  assert.ok(app.includes('lazy(() => recoverableLazyImport(() => import("./components/StudentOnboarding")'));
  assert.ok(app.includes('lazy(() => recoverableLazyImport(() => import("./components/StudyExamsPage")'));
  assert.ok(app.includes('lazy(() => recoverableLazyImport(() => import("./components/OfflineContentManager")'));
  assert.ok(!app.includes('import StudyExamsPage, { StudyExamsErrorBoundary }'));
  assert.ok(!exams.includes("export class StudyExamsErrorBoundary"));
  assert.ok(exams.includes('import { StudyExamsErrorBoundary } from "./StudyExamsErrorBoundary"'));
  assert.ok(read("src/components/StudyExamsErrorBoundary.tsx").includes("export class StudyExamsErrorBoundary"));
});
