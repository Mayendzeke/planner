import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const mia = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const miaStyles = readFileSync(new URL("../src/components/MiaFullscreen.css", import.meta.url), "utf8");
const miaEmbeddedStyles = readFileSync(new URL("../src/components/MiaEmbedded.css", import.meta.url), "utf8");
const miaViewport = readFileSync(new URL("../src/components/MiaViewportPolish.css", import.meta.url), "utf8");
const family3d = readFileSync(new URL("../src/student-3d-theme.css", import.meta.url), "utf8");
const navStyles = readFileSync(new URL("../src/navigation-experience.css", import.meta.url), "utf8");
const mobileNav = app.slice(app.indexOf('<nav className="mobile-bottom-nav"'), app.indexOf("</nav>", app.indexOf('<nav className="mobile-bottom-nav"')));

test("MIΛ stays embedded inside the Student workspace like Monitor MIΛ", () => {
  assert.doesNotMatch(app, /miaReturnPageRef/);
  assert.doesNotMatch(mia, /Return to previous page/);
  assert.match(app, /app-shell-mia/);
  assert.match(app, /main-area-mia/);
  assert.ok(mia.includes('import "./MiaEmbedded.css";'));
  assert.ok(miaEmbeddedStyles.includes(".app-shell-mia>.main-area.main-area-mia>.topbar{display:none!important}"));
  assert.ok(mia.includes('import "./MiaViewportPolish.css";'));
  assert.match(miaViewport, /grid-template-columns:270px minmax\(0,1fr\)!important/);
  assert.match(miaViewport, /height:100%!important/);
  assert.match(miaViewport, /border-radius:22px!important/);
  assert.match(miaViewport, /\.mia-messages\{[\s\S]*?overflow-y:auto!important/);
  assert.match(miaViewport, /\.mia-history-drawer\{[\s\S]*?display:flex!important/);
  assert.match(miaViewport, /\.page-footer/);
  assert.match(miaViewport, /display:none!important/);
});

test("student sidebar navigation is grouped by learning task", () => {
  for (const label of ["START HERE", "LEARN", "PRACTISE", "PLAN", "PROGRESS", "CONNECT", "ACCOUNT"]) {
    assert.ok(app.includes(label), "Missing navigation group: " + label);
  }
});

test("SiSwati language learning is available in the LEARN navigation group", () => {
  assert.match(app, /names: \["Learning Studio", "MIΛ", "Subjects", "Labs", "Study Materials & Resources", "Reading Library", "Languages"\]/);
  assert.match(app, /label: "Classroom"[\s\S]*?"Reading Library", "Languages"\].includes\(page\)/);
  assert.match(app, /name: "Languages", icon: Languages/);
});

test("mobile quick navigation exposes five direct thumb-reach destinations", () => {
  assert.match(app, /className="mobile-bottom-nav"/);
  for (const label of ["Today", "Classroom", "Practise", "Ask MIΛ", "Profile"]) {
    assert.ok(mobileNav.includes('label: "' + label + '"') || mobileNav.includes("<span>" + label + "</span>"), "Missing mobile destination: " + label);
  }
  assert.doesNotMatch(mobileNav, /<span>More<\/span>/);
  assert.match(app, /aria-label="Primary navigation"/);
  assert.match(app, /name: "MIΛ", icon: Brain/);
  assert.match(navStyles, /grid-template-columns: repeat\(5,minmax\(0,1fr\)\) !important/);
});
test("MIΛ history is always visible and only the Student system menu collapses", () => {
  assert.match(app, /aria-controls="student-navigation-drawer"/);
  assert.match(app, /aria-label="Primary navigation"/);
  assert.match(mia, /className="mia-history-drawer"/);
  assert.doesNotMatch(mia, /navigationOpenLocal|setNavigationOpenLocal/);
  assert.doesNotMatch(mia, /mia-navigation-menu|mia-sidebar-collapse|mia-mobile-sidebar-scrim/);
  assert.match(miaViewport, /\.mia-history-drawer\{[\s\S]*?display:flex!important/);
  assert.match(miaViewport, /grid-template-columns:minmax\(0,1fr\) minmax\(112px,34%\)/);
  assert.match(miaViewport, /\.mia-history-list\{[\s\S]*?overflow-x:auto!important/);
  assert.match(miaViewport, /\.app-shell-mia\.app-shell-sidebar-collapsed>\.sidebar \.desktop-sidebar-toggle\{[\s\S]*?display:grid!important/);
});

test("Games are in Practise and levels and referrals are in Progress", () => {
  assert.match(app, /label: "PRACTISE", names: \["Study & Exams", "Games"\]/);
  assert.match(app, /label: "PROGRESS", names: \["Progress", "My Level & Badges", "Rewards & referrals"\]/);
});

test("Student sidebar scrolls independently while profile and offline status stay anchored", () => {
  assert.match(navStyles, /sidebar-nav-slot[\s\S]*?overflow-y: auto/);
  assert.match(navStyles, /sidebar-bottom[\s\S]*?border-top: 1px solid var\(--border\)/);
  assert.match(navStyles, /max-height: 100dvh/);
});

test("Student floating navigation and page content respect mobile safe areas and wrapping", () => {
  assert.match(navStyles, /env\(safe-area-inset-bottom\)/);
  assert.match(navStyles, /overflow-wrap: anywhere/);
  assert.match(navStyles, /min-width: 0/);
  assert.match(navStyles, /width: min\(540px,calc\(100vw - 22px\)\)/);
});

test("Student All sections header is the single mobile navigation sheet entry", () => {
  assert.match(app, /className="mobile-app-sections"/);
  assert.match(app, /aria-label="All sections"/);
  assert.match(app, /mobileMenuTriggerRef\.current = event\.currentTarget/);
  assert.match(app, /className="nav-item student-sidebar-search"/);
  assert.doesNotMatch(app, /className="icon-button mobile-menu-button"/);
  assert.doesNotMatch(mobileNav, /<span>More<\/span>/);
});


test("Student drawer restores keyboard focus to the control that opened it", () => {
  assert.match(app, /mobileMenuTriggerRef = useRef<HTMLElement \| null>\(null\)/);
  assert.match(app, /mobileMenuTriggerRef\.current = event\.currentTarget/);
  assert.match(app, /mobileMenuTriggerRef\.current \?\? document\.querySelector/);
  assert.ok(app.includes(".mobile-app-bar [aria-controls=\"student-navigation-drawer\"]"));
  assert.match(app, /if \(trigger\?\.isConnected\) trigger\.focus\(\)/);
});



test("Student account destinations are grouped in the main menu instead of being hidden in utilities", () => {
  assert.match(app, /\{ name: "My profile", icon: UserRound \}/);
  assert.match(app, /\{ name: "Settings", icon: Settings2 \}/);
  assert.match(app, /label: "ACCOUNT", names: \["My profile", "Settings", "Subscription"\]/);
  assert.doesNotMatch(app, /aria-label="Settings and backup"/);
  assert.match(app, /className="nav-item install-app-link"/);
});

test("MIΛ history is a permanent companion rail with a responsive mobile strip", () => {
  assert.match(mia, /className="mia-history-drawer"/);
  assert.match(miaViewport, /grid-template-columns:270px minmax\(0,1fr\)!important/);
  assert.match(miaViewport, /grid-template-rows:58px 112px minmax\(0,1fr\)!important/);
  assert.match(miaViewport, /\.mia-history-item\{[\s\S]*?scroll-snap-align:start!important/);
  assert.doesNotMatch(mia, /mia-sidebar-collapse|mia-navigation-menu/);
});


test("Student and Monitor use the same fixed Study Space 3D appearance", () => {
  const theme = readFileSync(new URL("../src/student-3d-theme.css", import.meta.url), "utf8");
  assert.match(app, /const theme: "dark" = "dark"/);
  assert.match(app, /student-appearance-card/);
  assert.match(app, /Study Space 3D/);
  assert.match(theme, /--surface:#0A1931/);
  assert.match(theme, /--purple:#A99AFB/);
  assert.match(theme, /--mint:#70D7B6/);
  assert.match(theme, /--raised:0 18px 40px/);
  assert.match(theme, /--inset:inset 3px 3px 9px/);
  assert.match(theme, /linear-gradient\(145deg,#162D4C 0%,#0E2240 65%,#0C1D36 100%\)/);
  assert.match(theme, /prefers-reduced-motion:reduce/);
  assert.match(app, /localStorage\.setItem\("studyspace-theme", "dark"\)/);
});

test("Student loads the shared 3D skin after its layout and navigation styles", () => {
  const entry = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  assert.match(entry, /import "\.\/student-navigation-finish\.css";[\s\S]*?import "\.\/student-3d-theme\.css";/);
});


test("Study Space uses one official cap logo while MIΛ replies use a non-branded assistant mark", () => {
  assert.match(app, /className="brand-logo-image" src=\{import\.meta\.env\.BASE_URL \+ "favicon\.svg"\}/);
  assert.doesNotMatch(mia, /mia-company-logo|favicon\.svg/);
  assert.match(mia, /<div className="mia-message-avatar" aria-hidden="true"><Sparkles size=\{16\}\/>/);
  assert.match(mia, /<div className="mia-brand-copy">/);
  assert.doesNotMatch(mia, /mia-history-brand/);
});


test("MIΛ has no independent collapsible chat navigation", () => {
  assert.doesNotMatch(mia, /mia-sidebar-collapsed|mia-sidebar-expanded|navigationOpenLocal|mia-navigation-menu|mia-sidebar-collapse/);
  assert.match(miaViewport, /\.mia-navigation-menu,\s*\.app-shell-mia \.mia-sidebar-collapse,\s*\.app-shell-mia \.mia-mobile-sidebar-scrim\s*\{\s*display:none!important/);
  assert.match(miaViewport, /\.mia-history-drawer\{[\s\S]*?display:flex!important/);
  assert.match(miaViewport, /overflow:hidden!important/);
});





test("Student 3D styling reaches form fields, icon wells, pressed buttons and MIΛ controls", () => {
  assert.ok(family3d.includes('input:not([type="checkbox"]):not([type="radio"]):not([type="range"])'));
  assert.ok(family3d.includes("inset 3px 3px 9px rgba(0,0,0,.3)"));
  assert.ok(family3d.includes(".mia-help-option-icon"));
  assert.ok(family3d.includes(".mia-send-button"));
  assert.ok(family3d.includes(".primary-button:active"));
  assert.ok(family3d.includes("prefers-reduced-motion:reduce"));
});

test("Student pages keep crisp text by avoiding frosted blur and full-page movement", () => {
  assert.ok(family3d.includes("backdrop-filter:none!important"));
  assert.ok(family3d.includes("-webkit-backdrop-filter:none!important"));
  assert.ok(family3d.includes("animation:student-page-crisp-enter 180ms ease-out both!important"));
  assert.ok(family3d.includes("transform:none!important"));
  assert.ok(family3d.includes("clip-path:none!important"));
  assert.ok(family3d.includes("will-change:auto!important"));
});
