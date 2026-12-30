import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const mia = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const fullscreen = readFileSync(new URL("../src/components/MiaFullscreen.css", import.meta.url), "utf8");
const brandStyles = readFileSync(new URL("../src/brand-home-link.css", import.meta.url), "utf8");
const standard = readFileSync(new URL("../STUDYSPACE_DEVELOPMENT_STANDARD.md", import.meta.url), "utf8");
const pullRequest = readFileSync(new URL("../.github/pull_request_template.md", import.meta.url), "utf8");

test("student Study Space brand control returns to the home page", () => {
  assert.ok(app.includes('className="brand-home-link" onClick={() => { navigateToPage("Overview"); setMobileMenu(false); }}'));
  assert.ok(brandStyles.includes(".brand-home-link:focus-visible"));
});

test("student MIΛ fills the viewport with visible history and only the system menu collapses", () => {
  const viewport = readFileSync("src/components/MiaViewportPolish.css", "utf8");
  assert.ok(app.includes("app-shell-mia"));
  assert.doesNotMatch(mia, /navigationOpenLocal|mia-navigation-menu|mia-sidebar-collapse|mia-mobile-sidebar-scrim/);
  assert.ok(mia.includes("mia-history-drawer"));
  assert.ok(mia.includes("refreshConversationHistory"));
  assert.ok(mia.includes("openSavedConversation"));
  assert.ok(mia.includes("saveConversationTitle"));
  assert.ok(mia.includes("deleteSavedConversation"));
  assert.ok(mia.includes("Search conversations"));
  assert.ok(mia.includes("mia-header-new-chat"));
  assert.ok(!app.includes("onMenuClick={() => setMobileMenu(true)}"));
  assert.ok(viewport.includes("height:100dvh!important"));
  assert.ok(viewport.includes("grid-template-columns:270px minmax(0,1fr)!important"));
  assert.ok(viewport.includes("overflow:hidden!important"));
  assert.ok(viewport.includes("overflow-y:auto!important"));
  assert.ok(viewport.includes(".app-shell-mia.app-shell-sidebar-collapsed>.sidebar .desktop-sidebar-toggle"));
});

test("the uniform Study Space visual standard is part of the repository release process", () => {
  assert.ok(standard.includes("Mandatory design and experience rule"));
  assert.ok(standard.includes("Every development change, bug fix, refactor, integration, and upgrade"));
  assert.ok(pullRequest.includes("STUDYSPACE_DEVELOPMENT_STANDARD.md"));
  assert.ok(pullRequest.includes("Desktop and mobile layouts have been checked"));
  assert.ok(pullRequest.includes("Light and dark themes have been checked"));
});


test("Student page navigation and shared headers use purposeful, restrained iconography", () => {
  assert.doesNotMatch(app, /\\bSparkles\\b/);
  assert.ok(app.includes('{ name: "Today\'s Session", icon: Clock3 },'));
  assert.ok(app.includes('<BookOpen size={14}/> YOUR PERSONAL STUDY SPACE'));
});
