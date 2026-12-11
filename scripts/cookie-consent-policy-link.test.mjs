import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const consent = readFileSync("src/components/CookieConsentBanner.tsx", "utf8");
const terms = readFileSync("src/components/TermsAndConditions.tsx", "utf8");
const subscription = readFileSync("src/components/StudentSubscription.tsx", "utf8");
const accountSecurity = readFileSync("src/components/StudentAccountSecurity.tsx", "utf8");
const websiteContact = "https://mayendzeke.github.io/studyspace-website/#contact";

test("student consent banner links to the live privacy contact, not an unpublished policy", () => {
  assert.doesNotMatch(consent, /studyspace-website\/(?:cookies|privacy|refunds)\.html/);
  assert.ok(consent.includes(websiteContact));
  assert.match(consent, /full privacy and local-storage notice is being prepared/i);
  assert.match(consent, /Contact Study Space about privacy/);
});

test("terms and subscription pages do not link to unpublished public policy pages", () => {
  for (const source of [terms, subscription, accountSecurity]) {
    assert.doesNotMatch(source, /studyspace-website\/(?:cookies|privacy|refunds)\.html/);
    assert.ok(source.includes(websiteContact));
  }
  assert.match(terms, /Supporting public notices are being prepared/i);
  assert.match(accountSecurity, /Public privacy, local-storage and payment notices are being prepared/i);
});

test("optional consent controls do not imply that analytics or marketing providers are active", () => {
  assert.match(consent, /No analytics provider is enabled by this control alone/);
  assert.match(consent, /if introduced and separately configured/);
});
