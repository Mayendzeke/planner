import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/components/PdfViewer.tsx", import.meta.url), "utf8");

// Vite must resolve the packaged PDF.js worker to a production asset URL.\nassert.match(source, /import pdfWorkerUrl from "pdfjs-dist\\/build\\/pdf\\.worker\\.min\\.mjs\\?url"/);\nassert.match(source, /pdfjs\\.GlobalWorkerOptions\\.workerSrc = pdfWorkerUrl/);\nassert.doesNotMatch(source, /new URL\\("pdfjs-dist\\/build\\/pdf\\.worker\\.min\\.mjs"/);\n\n// PDF.js can transfer ownership of typed-array input buffers to its worker.
// The original ArrayBuffer must remain intact for the later pdf-lib form read
// and annotated-PDF export.
assert.match(source, /pdfjs\.getDocument\(\{\s*data:\s*new Uint8Array\(buffer\.slice\(0\)\)\s*\}\)/);
assert.match(source, /PDFDocument\.load\(sourceBuffer\.slice\(0\)\)/);
assert.match(source, /const bytes = await pdf\.save\(\)/);

console.log("PDF source-buffer preservation checks passed.");
