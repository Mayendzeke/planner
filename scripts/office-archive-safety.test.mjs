import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const safety = read("src/lib/officeArchiveSafety.ts");
const preview = read("src/lib/studyMaterialPreview.ts");
const word = read("src/components/DocxViewer.tsx");
const powerpoint = read("src/components/PowerPointDocumentViewer.tsx");
const library = read("src/components/StudentLibrary.tsx");
const fixture = read("scripts/document-reader-fixture.tsx");
const fixtureGenerator = read("scripts/document-reader-fixtures.mjs");
const smoke = read("scripts/document-reader-browser-smoke.mjs");

test("Office archive preflight bounds compressed and expanded document work before decompression", () => {
  assert.match(safety, /MAX_OFFICE_PREVIEW_FILE_BYTES = 25 \* 1024 \* 1024/);
  assert.match(safety, /MAX_OFFICE_ARCHIVE_UNPACKED_BYTES = 48 \* 1024 \* 1024/);
  assert.match(safety, /MAX_OFFICE_ARCHIVE_ENTRY_BYTES = 20 \* 1024 \* 1024/);
  assert.match(safety, /MAX_OFFICE_ARCHIVE_ENTRIES = 2_000/);
  assert.match(safety, /MAX_OFFICE_CENTRAL_DIRECTORY_BYTES = 4 \* 1024 \* 1024/);
  assert.match(safety, /ZIP_EOCD_SIGNATURE/);
  assert.match(safety, /ZIP_CENTRAL_SIGNATURE/);
  assert.match(safety, /unpackedSize > MAX_OFFICE_ARCHIVE_ENTRY_BYTES/);
  assert.match(safety, /totalUnpackedBytes > MAX_OFFICE_ARCHIVE_UNPACKED_BYTES/);
  assert.match(safety, /compressedSize \* 250/);
  assert.match(safety, /flags & 0x0001/);
  assert.match(safety, /part === "\.\."/);
  assert.match(safety, /OLE_COMPOUND_SIGNATURE/);
});

test("DOCX and PowerPoint viewers validate archive safety before handing files to renderers", () => {
  assert.ok(word.indexOf("inspectOfficePreviewFile(file, \"word\")") < word.indexOf("renderAsync(file"));
  assert.ok(powerpoint.includes('inspectOfficePreviewFile(file, "powerpoint")'));
  assert.match(powerpoint, /Presentation preview unavailable/);
  assert.match(powerpoint, /activeArchiveState\?\.status !== "ready"/);
});

test("study-material ZIP previews and every Student Library format have bounded inputs", () => {
  assert.ok(preview.indexOf("inspectOfficePreviewFile(file, kind)") < preview.indexOf("unzipSync(new Uint8Array(await file.arrayBuffer()))"));
  assert.match(preview, /MAX_TEXT_PREVIEW_BYTES = 12 \* 1024 \* 1024/);
  assert.match(preview, /file\.size > MAX_TEXT_PREVIEW_BYTES/);
  assert.match(preview, /file\.size > MAX_OFFICE_PREVIEW_FILE_BYTES/);
  assert.match(library, /viewing\.file\.size > MAX_FILE_SIZE/);
  assert.match(library, /larger than the 25 MB in-app preview limit/);
});

test("Chromium verifies an Office archive claiming 51 MB of unpacked parts is rejected before rendering", () => {
  assert.match(fixtureGenerator, /makeDeclaredOversizedOfficeArchive/);
  assert.match(fixture, /reader-oversized\.docx/);
  assert.match(fixture, /oversizedPreview\.kind !== "unsupported"/);
  assert.match(fixture, /oversizedPreview\.message\.includes\("48 MB"\)/);
  assert.match(fixture, /office-archive-preflight/);
  assert.match(smoke, /getByTestId\("office-archive-preflight"\)/);
});
