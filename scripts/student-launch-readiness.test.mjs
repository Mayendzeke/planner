import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("src/App.tsx", "utf8");
const guardian = readFileSync("src/components/GuardianConsentPage.tsx", "utf8");
const choices = readFileSync("src/components/CookieConsentBanner.tsx", "utf8");

test("guardian approval states the correct seven-day 168-hour trial", () => {
  assert.match(guardian, /7-day \(168-hour\) learning trial/);
  assert.doesNotMatch(guardian, /48-hour learning trial/);
});

test("student navigation places learning links before the profile card", () => {
  assert.ok(app.indexOf('<div className="nav-label">STUDY</div>') < app.indexOf('<div className="profile-card profile-card-with-id">'));
  assert.match(app, /className="desktop-sidebar-toggle".*?<X size=\{17\}/s);
  assert.match(app, /className="desktop-sidebar-reopen".*?<ArrowRight size=\{18\}/s);
  assert.ok(app.includes("mobileMenu ? <X size={19}/> : <ArrowRight size={19}/>"));
  assert.match(app, /aria-label=\{mobileMenu \? "Close menu" : "Open menu"\}/);
});

test("student privacy controls explain that no optional providers are active", () => {
  assert.match(app, /<CookieConsentBanner \/>/);
  assert.match(choices, /Essential storage supports sign-in/);
  assert.match(choices, /Optional analytics and marketing providers are not currently enabled/);
  assert.match(choices, /Reject non-essential/);
  assert.match(choices, /Accept all/);
  assert.doesNotMatch(choices, /cookies\.html|privacy\.html|terms\.html/);
});
