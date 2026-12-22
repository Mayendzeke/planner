import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/components/PdfViewer.tsx", import.meta.url), "utf8");
const preview = readFileSync(new URL("../src/lib/studyMaterialPreview.ts", import.meta.url), "utf8");
const runtime = readFileSync(new URL("../src/lib/pdfjsRuntime.ts", import.meta.url), "utf8");

// Every PDF entry point must share one singleton, preventing imports from
// overriding the worker with a relative URL that breaks on GitHub Pages.
assert.match(source, /import \{ pdfjs \} from "\.\.\/lib\/pdfjsRuntime"/);
assert.match(preview, /import \{ pdfjs \} from "\.\/pdfjsRuntime"/);
assert.match(runtime, /import pdfWorkerUrl from "pdfjs-dist\/build\/pdf\.worker\.min\.mjs\?url"/);
assert.match(runtime, /pdfjs\.GlobalWorkerOptions\.workerSrc = pdfWorkerUrl/);
assert.doesNotMatch(source, /GlobalWorkerOptions\.workerSrc/);
assert.doesNotMatch(preview, /GlobalWorkerOptions\.workerSrc|new URL\("pdfjs-dist\/build\/pdf\.worker\.min\.mjs"/);

// PDF.js can transfer ownership of typed-array input buffers to its worker.
// The original ArrayBuffer must remain intact for the later pdf-lib form read
// and annotated-PDF export.
assert.match(source, /pdfjs\.getDocument\(\{[\s\S]*?data:\s*new Uint8Array\(buffer\.slice\(0\)\)[\s\S]*?useSystemFonts:\s*true[\s\S]*?isEvalSupported:\s*false[\s\S]*?\}\)/);
assert.match(source, /PDFDocument\.load\(sourceBuffer\.slice\(0\)\)/);
assert.match(source, /const bytes = await pdf\.save\(\)/);

console.log("PDF source-buffer preservation checks passed.");


// PDF.js renders with a CSS-pixel viewport and a separate HiDPI backing store.
// Keep this contract explicit: mixing outputScale into the viewport changes
// layout dimensions and can clip or mis-size the canvas in embedded webviews.
assert.match(source, /const outputScale = Math\.min\(window\.devicePixelRatio \|\| 1, 2\)/);
assert.match(source, /const viewport = pdfPage\.getViewport\(\{ scale: fitScale \* zoom, rotation \}\)/);
assert.match(source, /canvas\.width = Math\.max\(1, Math\.floor\(viewport\.width \* outputScale\)\)/);
assert.match(source, /canvas\.style\.width = Math\.ceil\(viewport\.width\) \+ "px"/);
assert.match(source, /transform, background: "#ffffff", intent: "display"/);
assert.match(source, /pdfPage\.getOperatorList\(\)/);
assert.match(source, /canvasHasVisiblePdfContent\(canvas\)/);
assert.match(source, /setNativeViewer\(true\)/);
assert.match(source, /setStageHeight/);
assert.match(source, /fitMode === "page"/);
assert.match(source, /studyspace:pdf-bookmarks:/);
assert.match(source, /aria-label=\{bookmarkedPages\.includes\(page\)\?"Remove page bookmark":"Bookmark this page"\}/);

console.log("PDF canvas scaling, blank-page recovery, fit and bookmark checks passed.");
