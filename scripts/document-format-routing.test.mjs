import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const library = readFileSync("src/components/StudentLibrary.tsx", "utf8");
const preview = readFileSync("src/lib/studyMaterialPreview.ts", "utf8");

test("PDF, PowerPoint and Word files enter their dedicated viewers", () => {
  assert.match(library, /extension === "\.pdf"/);
  assert.match(library, /extension === "\.pptx" \|\| extension === "\.ppt"/);
  assert.match(library, /setPreview\(\{ kind: "powerpoint" \}\)/);
  assert.match(library, /extension === "\.docx"/);
  assert.match(library, /setPreview\(\{ kind: "word" \}\)/);
});

test("legacy Office formats are identified instead of receiving a misleading generic preview", () => {
  assert.match(preview, /"application\/msword": "\.doc"/);
  assert.match(preview, /"application\/vnd\.ms-excel": "\.xls"/);
  assert.match(preview, /"application\/vnd\.ms-powerpoint": "\.ppt"/);
  assert.match(preview, /legacy Word \.doc file/);
  assert.match(preview, /legacy Excel \.xls file/);
  assert.match(preview, /Legacy \.ppt presentations open through the Study Space presentation viewer/);
});
