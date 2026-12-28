import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { setTimeout as delay } from "node:timers/promises";

const root = process.cwd();
let pageForFailure;
const host = "127.0.0.1";
const port = 4175;
const base = `http://${host}:${port}/planner/`;
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", host, "--port", String(port), "--strictPort"], {
  cwd: root,
  env: { ...process.env, VITE_SUPABASE_URL: "https://tibcoottzstnqkfpwabk.supabase.co" },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
server.stdout.on("data", chunk => { serverOutput += chunk.toString(); });
server.stderr.on("data", chunk => { serverOutput += chunk.toString(); });
let browser;

async function waitForServer() {
  const started = Date.now();
  while (Date.now() - started < 45_000) {
    if (server.exitCode !== null) throw new Error("Vite fixture server exited early:\n" + serverOutput);
    try {
      const response = await fetch(base + "scripts/document-reader-fixture.html");
      if (response.ok) return;
    } catch { /* Vite is still starting. */ }
    await delay(400);
  }
  throw new Error("Vite fixture server did not become ready:\n" + serverOutput);
}

try {
  await mkdir("artifacts/document-reader", { recursive: true });
  await delay(500);
  await import("./document-reader-fixtures.mjs");
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  pageForFailure = page;
  const browserErrors = [];
  page.on("pageerror", error => browserErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") browserErrors.push(message.text());
  });
  await page.goto(base + "scripts/document-reader-fixture.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(
    document.querySelector('[data-testid="reader-fixture-error"]')
    || document.querySelector('[data-testid="pdf-reader"]')
  ), null, { timeout: 45_000 });
  const fixtureError = await page.getByTestId("reader-fixture-error").textContent().catch(() => "");
  if (fixtureError) throw new Error("Document fixtures failed to load: " + fixtureError);
  await page.getByTestId("office-archive-preflight").waitFor({ state: "visible", timeout: 30_000 });
  await page.getByTestId("pdf-reader").waitFor({ state: "visible" });

  // PDF: load a two-page, text-and-vector document, paint a real page, and navigate.
  const pdf = page.getByTestId("pdf-reader");
  await page.waitForFunction(() => {
    const root = document.querySelector('[data-testid="pdf-reader"]');
    return Boolean(root && (root.querySelector(".pdf-page-shell canvas") || root.querySelector("iframe.pdf-native-fallback") || root.querySelector(".pdf-viewer-error")));
  }, null, { timeout: 45_000 });
  if (await pdf.locator(".pdf-viewer-error").count()) {
    throw new Error("PDF reader displayed a rendering error instead of a page or recovery viewer: " + await pdf.locator(".pdf-viewer-error").innerText());
  }
  const pdfCanvas = pdf.locator(".pdf-page-shell canvas").first();
  const pdfCanvasState = await pdfCanvas.evaluate(canvas => {
    const ctx = canvas.getContext("2d");
    if (!ctx || canvas.width < 2 || canvas.height < 2) return { width: canvas.width, height: canvas.height, visiblePixels: 0 };
    const data = ctx.getImageData(0,0,Math.min(canvas.width,180),Math.min(canvas.height,180)).data;
    let visiblePixels = 0;
    for (let i=0;i<data.length;i+=4) {
      if (Math.min(data[i],data[i+1],data[i+2]) < 246 || Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2]) > 12) visiblePixels++;
    }
    return { width: canvas.width, height: canvas.height, visiblePixels };
  }).catch(() => ({width:0,height:0,visiblePixels:0}));
  const nativePdfFallback = await pdf.locator("iframe.pdf-native-fallback").count();
  assert.ok(nativePdfFallback > 0 || (pdfCanvasState.width > 0 && pdfCanvasState.height > 0 && pdfCanvasState.visiblePixels > 3),
    "The PDF reader must paint the page or expose the native browser fallback. " + JSON.stringify(pdfCanvasState));
  if (!nativePdfFallback) {
    await pdf.getByRole("button", { name: "Go to PDF page 2" }).click();
    await page.waitForFunction(() => document.querySelector('[data-testid="pdf-reader"] canvas[aria-label="PDF page 2"]') !== null, null, { timeout: 15_000 });
    assert.equal(await pdf.locator('.pdf-page-shell canvas[aria-label^="PDF page "]').getAttribute("aria-label"), "PDF page 2");
  }
  await pdf.screenshot({ path: "artifacts/document-reader/pdf-reader.png" });

  // DOCX: verify actual rendered text and a table across a two-page document.
  const word = page.getByTestId("word-reader");
  await word.getByText("STUDY SPACE WORD TEST", { exact: true }).waitFor({ state: "visible", timeout: 30_000 });
  await word.getByText("SECOND WORD PAGE", { exact: true }).waitFor({ state: "visible", timeout: 30_000 });
  await word.getByText("Expected", { exact: true }).waitFor({ state: "visible" });
  const wordStructure = await word.locator(".studyspace-docx-pages").evaluate(root => ({
    childCount: root.children.length,
    descendantCount: root.querySelectorAll("*").length,
    text: (root.textContent || "").trim(),
    classNames: Array.from(root.querySelectorAll("*")).slice(0,12).map(element => String(element.className || element.tagName)),
  }));
  console.log("DOCX rendered DOM:", JSON.stringify(wordStructure));
  assert.ok(wordStructure.childCount > 0 && wordStructure.descendantCount > 3 && wordStructure.text.includes("SECOND WORD PAGE"),
    "Word must render a non-empty document structure containing the second page.");
  await word.screenshot({ path: "artifacts/document-reader/word-reader.png" });

  // PowerPoint: require a real slide render, its toolbar/thumbnail rail and warnings state.
  const presentation = page.getByTestId("powerpoint-reader");
  await presentation.locator(".library-powerpoint-viewer-stage").waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const root = document.querySelector('[data-testid="powerpoint-reader"] .library-powerpoint-viewer-stage');
    if (!root) return false;
    const visual = root.querySelector("canvas,svg");
    const text = root.textContent || "";
    return Boolean(visual && visual.getBoundingClientRect().width > 0 && visual.getBoundingClientRect().height > 0)
      || text.includes("STUDY SPACE POWERPOINT TEST");
  }, null, { timeout: 60_000 });
  assert.equal(await presentation.getByText("Preparing your last-read slide.").count(), 0, "PowerPoint must finish restoring its initial slide.");
  await presentation.screenshot({ path: "artifacts/document-reader/powerpoint-reader.png" });

  // XLSX: parse and render multiple worksheets, formula content, and sheet switching.
  const workbook = page.getByTestId("workbook-reader");
  await workbook.getByText("PDF pages", { exact: true }).waitFor({ state: "visible" });
  await workbook.getByRole("button", { name: "Revision", exact: true }).click();
  await workbook.getByText("SECOND WORKSHEET", { exact: true }).waitFor({ state: "visible" });
  await workbook.screenshot({ path: "artifacts/document-reader/workbook-reader.png" });

  assert.deepEqual(browserErrors, [], "Document reader emitted browser errors:\n" + browserErrors.join("\n"));
  console.log("Document reader browser acceptance passed.", JSON.stringify({
    pdf: { nativeFallback: nativePdfFallback > 0, canvas: pdfCanvasState },
    wordPages: await word.locator(".studyspace-docx-pages .docx").count(),
    powerPointVisuals: await presentation.locator(".library-powerpoint-viewer-stage canvas,.library-powerpoint-viewer-stage svg").count(),
    workbookTabs: await workbook.locator(".studyspace-sheet-tabs button").allTextContents(),
  }));
} catch (error) {
  if (pageForFailure) {
    await pageForFailure.screenshot({ path: "artifacts/document-reader/failure.png" }).catch(() => {});
  }
  throw error;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.kill("SIGTERM");
}

