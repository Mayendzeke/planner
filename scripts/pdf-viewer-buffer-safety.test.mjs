import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/components/PdfViewer.tsx", import.meta.url), "utf8");
const globalStyles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const readerStyles = readFileSync(new URL("../src/components/PdfViewer.css", import.meta.url), "utf8");
const preview = readFileSync(new URL("../src/lib/studyMaterialPreview.ts", import.meta.url), "utf8");
const runtime = readFileSync(new URL("../src/lib/pdfjsRuntime.ts", import.meta.url), "utf8");
const vite = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
const pwaSmoke = readFileSync(new URL("./student-pwa-offline-smoke.mjs", import.meta.url), "utf8");

// Every PDF entry point must share one PDF.js singleton and the same locally bundled worker.
assert.match(source, /import \{ pdfjs \} from "\.\.\/lib\/pdfjsRuntime"/);
assert.match(preview, /import \{ pdfjs \} from "\.\/pdfjsRuntime"/);
assert.match(runtime, /import pdfWorkerUrl from "pdfjs-dist\/build\/pdf\.worker\.min\.mjs\?url"/);
assert.match(runtime, /pdfjs\.GlobalWorkerOptions\.workerSrc = pdfWorkerUrl/);
assert.doesNotMatch(source, /GlobalWorkerOptions\.workerSrc/);
assert.doesNotMatch(preview, /GlobalWorkerOptions\.workerSrc|new URL\("pdfjs-dist\/build\/pdf\.worker\.min\.mjs"/);

// PDF.js can transfer ownership of typed-array input buffers to its worker. The original
// bytes remain available for pdf-lib form inspection and annotated-PDF export.
assert.match(source, /pdfjs\.getDocument\(\{[\s\S]*?data:\s*new Uint8Array\(buffer\.slice\(0\)\)[\s\S]*?useSystemFonts:\s*true[\s\S]*?isEvalSupported:\s*false[\s\S]*?\}\)/);
assert.match(source, /PDFDocument\.load\(sourceBuffer\.slice\(0\)\)/);
assert.match(source, /const bytes = await pdf\.save\(\)/);

// The installed PWA must precache the worker rather than rely on a first-use network fetch.
assert.match(vite, /globPatterns:[\s\S]*?mjs/);
assert.doesNotMatch(vite, /pdf\.worker\.min-\*\.mjs/);
assert.match(vite, /maximumFileSizeToCacheInBytes:\s*4\s*\*\s*1024\s*\*\s*1024/);
assert.ok(pwaSmoke.includes("pdf") && pwaSmoke.includes("worker"), "The offline smoke test must locate the PDF.js worker asset.");
assert.ok(pwaSmoke.includes('fetch(url, { cache: "no-store" })'), "The offline smoke test must fetch the PDF.js worker itself.");
assert.match(pwaSmoke, /await context\.setOffline\(true\)/);

// Rendering uses CSS-pixel geometry and a bounded backing store so a huge scanned page
// cannot allocate unbounded memory on phones or installed desktop PWAs.
assert.match(source, /const deviceScale = Math\.min\(window\.devicePixelRatio \|\| 1, 2\)/);
assert.match(source, /Math\.sqrt\(12_000_000 \/ pageArea\)/);
assert.match(source, /8192 \/ Math\.max\(viewport\.width, viewport\.height, 1\)/);
assert.match(source, /Math\.max\(0\.000001, \(stageWidth - 32\) \/ baseViewport\.width\)/);
assert.match(source, /canvas\.width = Math\.max\(1, Math\.floor\(viewport\.width \* outputScale\)\)/);
assert.match(source, /canvas\.style\.width = Math\.ceil\(viewport\.width\) \+ "px"/);
assert.match(source, /transform, background: "#ffffff", intent: "display"/);
assert.match(source, /if \\(!cancelled && !canvasHasVisiblePdfContent\\(canvas\\)\\)/);
assert.doesNotMatch(source, /getOperatorList\\(\\)/);

// Worker, parse, or page-render failures must exit the endless spinner and open the native
// browser viewer. The learner can retry PDF.js after the worker cache or connection recovers.
assert.match(source, /30_000/);
assert.match(source, /loadingTimedOut/);
assert.match(source, /Promise\\.race\\(\\[/);
assert.match(source, /new Promise<never>\\(\\(_, reject\\) =>/);
assert.match(source, /file\.slice\(0, file\.size, "application\/pdf"\)/, "The browser PDF fallback must use an explicit PDF MIME type even when storage labelled the source as a generic binary blob.");
assert.match(source, /setNativeViewer\(true\)/);
assert.match(source, /setDocumentRetry\(value => value \+ 1\)/);
assert.match(source, /Switched to your browser's built-in PDF reader/);
assert.match(source, /could not paint this page/);
assert.match(source, /aria-label=\{nativeViewer \? "Return to Study Space reader" : "Use browser PDF view"\}/);

// Preserve fit, zoom, bookmarks and original-document annotations.
assert.match(source, /fitMode === "page"/);
assert.match(source, /studyspace:pdf-bookmarks:/);
assert.match(source, /aria-label=\{bookmarkedPages\.includes\(page\)\?"Remove page bookmark":"Bookmark this page"\}/);
assert.match(source, /const scaleX = canvas\.width \/ Math\.max\(1, width\)/);


/* The annotation canvas is layered over the PDF canvas. It must stay transparent:
   applying the generic white PDF canvas background to it hides every document page. */
assert.ok(globalStyles.includes(".pdf-viewer-stage canvas:not(.pdf-annotation-layer)"));
assert.ok(globalStyles.includes(".pdf-page-shell>canvas:not(.pdf-annotation-layer)"));
assert.ok(globalStyles.includes(".pdf-page-shell .pdf-annotation-layer{position:absolute;z-index:2;left:0;top:0;touch-action:none;background:transparent!important;box-shadow:none!important}"));
assert.ok(readerStyles.includes(".pdf-page-shell .pdf-annotation-layer {"));
assert.ok(readerStyles.includes("background: transparent !important;"));
assert.ok(readerStyles.includes("box-shadow: none !important;"));
assert.ok(readerStyles.includes("flex-wrap: wrap !important;"));
assert.ok(readerStyles.includes("overflow: visible !important;"));
assert.ok(readerStyles.includes("flex: 1 1 100% !important;"));

assert.match(preview, /30_000/);
assert.match(preview, /PDF text extraction exceeded the 30-second reading limit/);
assert.match(preview, /useSystemFonts:true,isEvalSupported:false/);
console.log("PDF worker installation, deterministic timeout recovery, annotation transparency, responsive reader layout, offline precache and canvas safety contracts passed.");
