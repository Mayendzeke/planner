import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const previewUrl = "http://127.0.0.1:4174/planner/";

async function waitForPreview(server) {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error("Vite preview exited before it became ready.");
    try {
      const response = await fetch(previewUrl);
      if (response.ok) return;
    } catch {
      // The preview server is still starting.
    }
    await delay(500);
  }
  throw new Error("Vite preview did not become ready within 45 seconds.");
}

async function main() {
  const server = spawn("npm", ["run", "preview", "--", "--host", "127.0.0.1", "--port", "4174", "--strictPort", "--bypass-lock"], {
    stdio: "inherit",
    env: process.env,
  });
  let browser;

  try {
    await waitForPreview(server);
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      serviceWorkers: "allow",
    });
    const page = await context.newPage();

    await page.goto(previewUrl, { waitUntil: "domcontentloaded" });
    await page.locator(".sa-page:not(.sa-page-single)").waitFor({ state: "visible", timeout: 30_000 });

    const registration = await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      if (!registrations.length) throw new Error("The production PWA did not register a service worker.");
      const ready = await navigator.serviceWorker.ready;
      return {
        scope: ready.scope,
        state: ready.active?.state ?? "missing",
      };
    });
    assert.ok(registration.scope.endsWith("/planner/"), "The service worker must be scoped to the GitHub Pages app path.");
    assert.equal(registration.state, "activated", "The service worker must activate before offline testing.");

    // The PDF.js worker is a required part of the document reader, not an
    // optional first-use download. Confirm it is in the installed PWA's
    // Workbox precache before going offline.
    const workerUrl = await page.evaluate(async () => {
      const cacheNames = await caches.keys();
      for (const cacheName of cacheNames) {
        const cache = await caches.open(cacheName);
        const requests = await cache.keys();
        const worker = requests.find(request => /\/assets\/pdf\.worker\.min-[^/]+\.mjs(?:\?|$)/.test(new URL(request.url).pathname));
        if (worker) return worker.url;
      }
      return null;
    });
    assert.ok(workerUrl, "The active PWA must precache the version-matched PDF.js worker asset.");

    // Reload once while online so the current page is controlled by the worker.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), { timeout: 15_000 });
    await page.locator(".sa-page:not(.sa-page-single)").waitFor({ state: "visible", timeout: 15_000 });

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.locator(".sa-page:not(.sa-page-single)").waitFor({ state: "visible", timeout: 15_000 });

    const offlineState = await page.evaluate(() => ({
      online: navigator.onLine,
      title: document.title,
      rootExists: Boolean(document.querySelector("#root")),
      accessFormExists: Boolean(document.querySelector(".sa-page:not(.sa-page-single)")),
      serviceWorkerControlsPage: Boolean(navigator.serviceWorker.controller),
    }));
    assert.equal(offlineState.online, false, "The browser must be genuinely offline during this check.");
    assert.equal(offlineState.rootExists, true, "The cached app shell must mount offline.");
    assert.equal(offlineState.accessFormExists, true, "The cached Student app entry screen must render offline.");
    assert.equal(offlineState.serviceWorkerControlsPage, true, "The service worker must serve the offline navigation.");

    const offlineWorker = await page.evaluate(async (url) => {
      const response = await fetch(url, { cache: "no-store" });
      const bytes = await response.arrayBuffer();
      return {
        ok: response.ok,
        status: response.status,
        byteLength: bytes.byteLength,
        contentType: response.headers.get("content-type") || "",
      };
    }, workerUrl);
    assert.equal(offlineWorker.ok, true, "The pre-cached PDF.js worker must still load while the browser is offline: " + JSON.stringify(offlineWorker));
    assert.ok(offlineWorker.byteLength > 500_000, "The cached PDF.js worker must be complete, not a tiny error response.");
    assert.match(offlineWorker.contentType, /javascript|ecmascript/i, "The PDF.js worker must retain a JavaScript MIME type.");

    console.log("Student PWA offline smoke passed: the app shell and the full PDF.js worker are both served from cache after a real offline reload.");
    await context.close();
  } finally {
    if (browser) await browser.close();
    if (server.exitCode === null) server.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
