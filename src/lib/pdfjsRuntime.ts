import * as pdfjs from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// One PDF.js singleton is shared by every document-reading path. Vite emits
// the worker as a hashed production asset, avoiding relative worker URLs that
// silently fail on nested GitHub Pages routes.
pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export { pdfjs };
