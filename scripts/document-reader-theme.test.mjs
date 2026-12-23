import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const viewer = readFileSync(new URL("../src/components/ViewerTools.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/components/ViewerTools.css", import.meta.url), "utf8");
const pdf = readFileSync(new URL("../src/components/PdfViewer.tsx", import.meta.url), "utf8");

test("the shared document reader exposes exactly two appearance modes", () => {
  assert.match(viewer, /type Theme = "light" \| "dark"/);
  assert.match(viewer, /const THEMES: readonly Theme\[\] = \["light", "dark"\]/);
  assert.match(viewer, /aria-label="Appearance"/);
  assert.match(viewer, /Light reader appearance/);
  assert.match(viewer, /Dark reader appearance/);
  assert.doesNotMatch(viewer, />\s*(?:Paper|Sepia|Night)\s*</);
  assert.doesNotMatch(css, /viewer-tools-(?:sepia|night)/);
});

test("legacy reader preferences migrate into the two supported modes", () => {
  assert.match(viewer, /export function normalizeViewerTheme\(value: string\): Theme/);
  assert.match(viewer, /value === "dark" \|\| value === "night"/);
  assert.match(viewer, /normalizeViewerTheme\(read\("studyspace-viewer-theme", "light"\)\)/);
  assert.match(viewer, /write\("studyspace-viewer-theme", theme\)/);
});

test("dark appearance styles the complete reader chrome for every supported format", () => {
  for (const selector of [
    ".viewer-tools-dark .viewer-tools-bar",
    ".viewer-tools-dark .viewer-tools-stage",
    ".viewer-tools-dark .pdf-viewer",
    ".viewer-tools-dark .pdf-reader-toolbar",
    ".viewer-tools-dark .pdf-viewer-stage",
    ".viewer-tools-dark .studyspace-sheet-viewer",
    ".viewer-tools-dark .studyspace-sheet-grid",
    ".viewer-tools-dark .library-preview-text",
    ".viewer-tools-dark .library-preview-slide",
    ".viewer-tools-dark .library-preview-table-wrap",
  ]) {
    assert.ok(css.includes(selector), "Missing dark reader surface: " + selector);
  }
});

test("appearance changes never invert or recolour original document pages", () => {
  assert.match(css, /\.viewer-tools-dark \.pdf-page-shell\s*\{[^}]*background:\s*#fff/i);
  assert.match(css, /\.viewer-tools-dark \.studyspace-docx-pages \.docx\s*\{[^}]*filter:\s*none/i);
  assert.doesNotMatch(css, /\.viewer-tools-dark \.viewer-tools-page\s*\{[^}]*filter:\s*invert/i);
  assert.doesNotMatch(css, /\.viewer-tools-dark \.viewer-tools-page\s*\{[^}]*filter:\s*sepia/i);
});

test("reader zoom and resume behaviour remain available", () => {
  assert.match(viewer, /studyspace-viewer-pos:/);
  assert.match(viewer, /setZoom\(value => Math\.min\(250, value \+ 10\)\)/);
  assert.match(viewer, /Resumed where you left off/);
});

test("PDF reading has both automatic blank-canvas recovery and a manual retry action", () => {
  assert.match(pdf, /function canvasHasVisiblePdfContent/);
  assert.match(pdf, /operators\.fnArray\.length > 0 && !canvasHasVisiblePdfContent\(canvas\)/);
  assert.match(pdf, /setNativeViewer\(true\)/);
  assert.match(pdf, /function retryPageRender\(\)/);
  assert.match(pdf, /setRenderRetry\(value => value \+ 1\)/);
  assert.match(pdf, /aria-label="Retry page rendering"/);
});
