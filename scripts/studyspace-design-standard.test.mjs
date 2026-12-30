import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const mia = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const fullscreen = readFileSync(new URL("../src/components/MiaFullscreen.css", import.meta.url), "utf8");
const brandStyles = readFileSync(new URL("../src/brand-home-link.css", import.meta.url), "utf8");
const standard = readFileSync(new URL("../STUDYSPACE_DEVELOPMENT_STANDARD.md", import.meta.url), "utf8");
const family = readFileSync(new URL("../src/studyspace-family-theme.css", import.meta.url), "utf8");
const games = readFileSync(new URL("../src/components/StudentGamesPage.css", import.meta.url), "utf8");
const mobileNative = readFileSync(new URL("../src/mobile-native-experience.css", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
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
  assert.doesNotMatch(app, /Sparkles/);
  assert.ok(app.includes('{ name: "Today\'s Session", icon: Clock3 },'));
  assert.ok(app.includes('<BookOpen size={14}/> YOUR PERSONAL STUDY SPACE'));
});


test("all Student surfaces and embedded components stay sharp in every app theme", () => {
  assert.ok(family.includes(".app-shell :where(*)"));
  assert.ok(family.includes(".app-shell .sidebar.glass-panel *"));
  assert.ok(family.includes(".app-shell .sidebar.glass-panel *"));
  assert.ok(family.includes("#root .app-shell .sidebar.glass-panel"));
  assert.ok(family.includes("backdrop-filter:none!important"));
  assert.ok(family.includes(".student-access-glow"));
  assert.ok(family.includes("display:none!important"));
  assert.ok(games.includes(".ss-game-card::before"));
  assert.ok(games.includes(".ss-game-tone-"));
  assert.ok(family.includes("background:var(--ss-family-card)!important"));
});


test("PowerPoint preview runtime dependency is declared for reproducible production builds", () => {
  assert.equal(packageJson.dependencies["@extend-ai/react-pptx"], "0.2.2");
  assert.equal(packageJson.dependencies.regl, "^2.1.1");
});


test("Student removes animated sidebar haze and keeps decorative learning surfaces calm", () => {
  assert.ok(family.includes(".app-shell .sidebar::after"));
  assert.ok(family.includes("display:none!important"));
  assert.ok(family.includes(".learning-studio-orbit i"));
  assert.ok(family.includes("background-image:none!important"));
});


test("Student native mobile navigation provides five direct thumb-reach destinations", () => {
  assert.match(app, /label: "Today", page: "Overview"/);
  assert.match(app, /label: "Classroom", page: "Learning Studio"/);
  assert.match(app, /label: "Practise", page: "Study & Exams"/);
  assert.match(app, /label: "Ask MIΛ", page: "MIΛ"/);
  assert.match(app, /label: "Profile", page: "My profile"/);
  assert.ok(!app.slice(app.indexOf('className="mobile-bottom-nav"'), app.indexOf("{globalSearchOpen&&")).includes("<span>More</span>"));
});
test("Student mobile home, all-sections sheet and install prompt respect thumb and safe-area layout", () => {
  assert.match(app, /className="mobile-app-bar"/);
  assert.match(app, /className="mobile-app-sections"/);
  assert.match(app, /className="mobile-install-banner"/);
  assert.ok(app.includes("!isStandalone && !installBannerDismissed"));
  assert.ok(app.includes('installPrompt ? "Install" : "Steps"'));
  assert.ok(mobileNative.includes("bottom:calc(76px + env(safe-area-inset-bottom))"));
  assert.ok(mobileNative.includes("min-height:52px!important"));
  assert.ok(family.includes("font-size:16px!important"));
  assert.ok(mobileNative.includes("max-height:min(82dvh,760px)"));
});
test("Student mobile clarity rules explicitly disable backdrop blur", () => {
  assert.ok(mobileNative.includes("backdrop-filter:none!important"));
  assert.ok(family.includes("html body #root .app-shell :where(*)"));
});

test("Student mobile dock remains available inside MIΛ", () => {
  assert.ok(mobileNative.includes("html body #root .app-shell .mobile-bottom-nav"));
  assert.ok(mobileNative.includes(".app-shell.app-shell-mia>.main-area.main-area-mia"));
});
