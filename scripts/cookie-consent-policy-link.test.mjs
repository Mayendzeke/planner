import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/CookieConsentBanner.tsx", "utf8");

test("student consent banner never links to an unpublished cookie policy", () => {
  assert.doesNotMatch(source, /studyspace-website\/cookies\.html/);
  assert.match(source, /studyspace-website\/#contact/);
  assert.match(source, /full privacy and local-storage notice is being prepared/i);
  assert.match(source, /Contact Study Space about privacy/);
});

test("optional consent controls do not imply that analytics or marketing providers are active", () => {
  assert.match(source, /No analytics provider is enabled by this control alone/);
  assert.match(source, /if introduced and separately configured/);
});
