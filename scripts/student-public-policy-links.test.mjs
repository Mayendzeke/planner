import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cookie = readFileSync("src/components/CookieConsentBanner.tsx", "utf8");
const terms = readFileSync("src/components/TermsAndConditions.tsx", "utf8");
const subscription = readFileSync("src/components/StudentSubscription.tsx", "utf8");
const security = readFileSync("src/components/StudentAccountSecurity.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const browserSmoke = readFileSync("scripts/student-browser-smoke.mjs", "utf8");
const contact = "https://mayendzeke.github.io/studyspace-website/#contact";
const unpublishedPolicyPath = /studyspace-website\/(?:privacy|terms|cookies|refunds|business)\.html/;

test("public-facing student screens use the live privacy contact route, not unpublished policy pages", () => {
  for (const source of [cookie, terms, subscription, security]) {
    assert.doesNotMatch(source, unpublishedPolicyPath);
    assert.ok(source.includes(contact), "A public-facing policy or support screen must link to the verified contact route.");
  }
});

test("consent preferences are available before sign-in and on guardian and terms routes", () => {
  assert.match(app, /studyspace_terms[^\n]*CookieConsentBanner/);
  assert.match(app, /guardian_consent[^\n]*CookieConsentBanner/);
  assert.match(app, /if \(!supabase\)[^\n]*CookieConsentBanner/);
  assert.match(app, /if \(!cloudAuthenticated\)[^\n]*CookieConsentBanner/);
  assert.match(app, /if \(termsAccepted === false\) return <>[\s\S]*?<CookieConsentBanner \/><\/>;/);
  assert.match(app, /if \(accessStatusError\)[^\n]*CookieConsentBanner/);
});

test("browser smoke verifies consent choices persist after a reload", () => {
  assert.match(browserSmoke, /studyspace-student-storage-preferences-v1/);
  assert.match(browserSmoke, /Analytics preference must be restored after reload/);
  assert.match(browserSmoke, /Marketing preference must remain rejected after reload/);
});

test("mobile navigation exposes the All sections action and an explicit close name", () => {
  assert.match(app, /aria-label="All sections"/);
  assert.match(app, /className="mobile-app-sections"/);
  assert.match(app, /aria-label="Close navigation"/);
});

test("privacy request controls provide safe email and WhatsApp handoff without collecting credentials", () => {
  assert.match(security, /mailto:ayandaagustozwane@gmail\.com/);
  assert.match(security, /wa\.me\/26879940955/);
  assert.match(security, /parent or legal guardian must submit the request/i);
  assert.match(security, /Do not send passwords, MoMo PINs or one-time codes/);
  assert.match(security, /Email is not sent until you press Send in your email app/);
});

test("payment disclosure explains one-off plans and avoids an unpublished refund-policy link", () => {
  assert.match(subscription, /one-off purchase/i);
  assert.match(subscription, /no automatic renewal or recurring charge/i);
  assert.match(subscription, /provider fee/i);
});
