import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/components/PdfViewer.tsx", import.meta.url), "utf8");
const globalStyles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const readerStyles = readFileSync(new URL("../src/components/PdfViewer.css", import.meta.url), "utf8");
const preview = readFileSync(new URL("../src/lib/studyMaterialPreview.ts", import.meta.url), "utf8");
const runtime = readFileSync(new URL("../src/lib/pdfjsRuntime.ts", import.meta.url), "utf8");
const vite = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
const pwaSmoke = readFileSync(new URL("./student-pwa-offline-smoke.mjs", import.meta.url), "utf8");

// All PDF paths share one locally bundled PDF.js worker and preserve the original bytes.
assert.match(source, /import \{ pdfjs \} from "\.\.\/lib\/pdfjsRuntime"/);
assert.match(preview, /import \{ pdfjs \} from "\.\/pdfjsRuntime"/);
assert.match(runtime, /import pdfWorkerUrl from "pdfjs-dist\/build\/pdf\.worker\.min\.mjs\?url"/);
assert.match(runtime, /pdfjs\.GlobalWorkerOptions\.workerSrc = pdfWorkerUrl/);
assert.doesNotMatch(source, /GlobalWorkerOptions\.workerSrc/);
assert.doesNotMatch(preview, /GlobalWorkerOptions\.workerSrc|new URL\("pdfjs-dist\/build\/pdf\.worker\.min\.mjs"/);
assert.match(source, /data:\s*new Uint8Array\(buffer\.slice\(0\)\)/);
assert.match(source, /PDFDocument\.load\(sourceBuffer\.slice\(0\)\)/);
assert.match(source, /const bytes = await pdf\.save\(\)/);

// PDF.js timeouts trigger a defined browser-viewer recovery instead of an endless spinner.
assert.match(source, /loadingTimedOut/);
assert.match(source, /workerTimeout = window\.setTimeout/);
assert.match(source, /30_000/);
assert.ok(source.includes("Promise.race(["));
assert.ok(source.includes("new Promise<never>((_, reject) =>"));
assert.ok(source.includes("if (!cancelled && !canvasHasVisiblePdfContent(canvas))"));
assert.ok(!source.includes("getOperatorList()"));
assert.match(source, /setNativeViewer\(true\)/);
assert.match(source, /Switched to your browser's built-in PDF reader/);
assert.match(source, /file\.slice\(0, file\.size, "application\/pdf"\)/);

// MIΛ's independent PDF text-extraction path has the same bounded-work contract.
assert.match(preview, /PDF text extraction exceeded the 30-second reading limit/);
assert.match(preview, /useSystemFonts:true,isEvalSupported:false/);

// The installed PWA precaches the PDF.js worker and its actual URL is tested offline.
assert.match(vite, /globPatterns:[\s\S]*?mjs/);
assert.match(vite, /maximumFileSizeToCacheInBytes:\s*4\s*\*\s*1024\s*\*\s*1024/);
assert.ok(pwaSmoke.includes("pdf") && pwaSmoke.includes("worker"));
assert.ok(pwaSmoke.includes('fetch(url, { cache: "no-store" })'));
assert.match(pwaSmoke, /await context\.setOffline\(true\)/);

// Canvas allocation is bounded for large scanned pages and high-DPI installed devices.
assert.match(source, /const deviceScale = Math\.min\(window\.devicePixelRatio \|\| 1, 2\)/);
assert.match(source, /Math\.sqrt\(12_000_000 \/ pageArea\)/);
assert.match(source, /8192 \/ Math\.max\(viewport\.width, viewport\.height, 1\)/);
assert.match(source, /canvas\.width = Math\.max\(1, Math\.floor\(viewport\.width \* outputScale\)\)/);

// Annotation overlays must remain transparent over the actual PDF page canvas.
assert.ok(globalStyles.includes(".pdf-viewer-stage canvas:not(.pdf-annotation-layer)"));
assert.ok(globalStyles.includes(".pdf-page-shell>canvas:not(.pdf-annotation-layer)"));
assert.ok(globalStyles.includes(".pdf-page-shell .pdf-annotation-layer{position:absolute;z-index:2;left:0;top:0;touch-action:none;background:transparent!important;box-shadow:none!important}"));
assert.ok(readerStyles.includes(".pdf-page-shell .pdf-annotation-layer {"));
assert.ok(readerStyles.includes("background: transparent !important;"));
assert.ok(readerStyles.includes("box-shadow: none !important;"));
console.log("PDF worker, deterministic timeout recovery, blank-canvas fallback, annotation transparency and offline-worker contracts passed.");
