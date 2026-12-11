import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const page = await readFile(new URL("../src/components/GuardianConsentPage.tsx", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("guardian invite bearer token is captured and removed from the URL before paint", () => {
  assert.match(page, /useLayoutEffect\(\(\) =>/);
  assert.match(page, /url\.searchParams\.get\("guardian_consent"\)/);
  assert.match(page, /url\.searchParams\.delete\("guardian_consent"\)/);
  assert.match(page, /window\.history\.replaceState\(/);
  assert.match(page, /setToken\(inviteToken\)/);
  assert.doesNotMatch(page, /useMemo\(\(\) => new URLSearchParams\(window\.location\.search\)/);
});

test("the app declares a no-referrer policy", () => {
  assert.match(html, /<meta\s+name="referrer"\s+content="no-referrer"\s*\/?\s*>/i);
});
