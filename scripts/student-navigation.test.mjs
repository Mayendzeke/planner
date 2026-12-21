import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const mia = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const miaStyles = readFileSync(new URL("../src/components/MiaFullscreen.css", import.meta.url), "utf8");
const miaEmbeddedStyles = readFileSync(new URL("../src/components/MiaEmbedded.css", import.meta.url), "utf8");
const family3d = readFileSync(new URL("../src/student-3d-theme.css", import.meta.url), "utf8");
const navStyles = readFileSync(new URL("../src/navigation-experience.css", import.meta.url), "utf8");
const mobileNav = app.slice(app.indexOf('<nav className="mobile-bottom-nav"'), app.indexOf("</nav>", app.indexOf('<nav className="mobile-bottom-nav"')));

test("MIΛ stays embedded inside the Student workspace like Monitor MIΛ", () => {
  assert.doesNotMatch(app, /miaReturnPageRef/);
  assert.doesNotMatch(mia, /Return to previous page/);
  assert.match(app, /app-shell-mia/);
  assert.match(app, /main-area-mia/);
  assert.ok(mia.includes('import "./MiaEmbedded.css";'));
  assert.match(miaEmbeddedStyles, /\.app-shell-mia>\.main-area\.main-area-mia>\.topbar\s*\{[\s\S]*?display:flex!important/);
  assert.match(miaEmbeddedStyles, /grid-template-columns:280px minmax\(0,1fr\)!important/);
  assert.match(miaEmbeddedStyles, /height:760px!important/);
  assert.match(miaEmbeddedStyles, /\.page-footer\{display:flex!important/);
  assert.match(miaEmbeddedStyles, /mia-studio-shell\.mia-sidebar-expanded/);
});

test("student sidebar navigation is grouped by learning task", () => {
  for (const label of ["START HERE", "LEARN", "PRACTISE", "PLAN", "PROGRESS", "CONNECT", "ACCOUNT"]) {
    assert.ok(app.includes(label), "Missing navigation group: " + label);
  }
});

test("SiSwati language learning is available in the LEARN navigation group", () => {
  assert.match(app, /names: \["Learning Studio", "MIΛ", "Subjects", "Labs", "Study Materials & Resources", "Reading Library", "Languages"\]/);
  assert.match(app, /label: "Learn"[\s\S]*?"Reading Library", "Languages"\].includes\(page\)/);
  assert.match(app, /name: "Languages", icon: Languages/);
});

test("mobile quick navigation exposes five clear destinations and leaves MIΛ in the Learn sidebar", () => {
  assert.match(app, /className="mobile-bottom-nav"/);
  for (const label of ["Home", "Learn", "Planner", "Tests", "More"]) {
    assert.ok(mobileNav.includes('label: "' + label + '"') || mobileNav.includes("<span>" + label + "</span>"), "Missing mobile destination: " + label);
  }
  assert.doesNotMatch(mobileNav, /MIΛ/);
  assert.match(mobileNav, /aria-label=\{mobileMenu \? "Close More menu" : "More"\}/);
  assert.match(app, /name: "MIΛ", icon: Brain/);
  assert.match(navStyles, /grid-template-columns: repeat\(5,minmax\(0,1fr\)\) !important/);
  assert.match(mobileNav, /<Menu size=\{19\}\/>/);
});

test("embedded MIΛ preserves both Student and MIΛ navigation controls", () => {
  assert.match(app, /aria-controls="student-navigation-drawer"/);
  assert.match(app, /aria-label="Quick navigation"/);
  assert.match(mia, /aria-controls="mia-history-drawer"/);
  assert.match(mia, /aria-expanded=\{navigationOpenLocal\}/);
  assert.match(miaEmbeddedStyles, /\.app-shell-mia \.mia-navigation-menu/);
  assert.match(miaEmbeddedStyles, /\.app-shell-mia>\.sidebar\.glass-panel\.sidebar-open/);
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

test("Student topbar drawer fallback is visible on mobile and hidden on desktop", () => {
  assert.match(navStyles, /@media \(max-width:760px\)[\s\S]*?\.topbar \.mobile-menu-button\s*\{\s*display:\s*grid !important/s);
  assert.match(navStyles, /@media \(min-width:761px\)[\s\S]*?\.topbar \.mobile-menu-button\s*\{\s*display:\s*none !important/s);
  assert.match(app, /className="icon-button mobile-menu-button" aria-label="Open menu"/);
});


test("Student drawer restores keyboard focus to the control that opened it", () => {
  assert.match(app, /mobileMenuTriggerRef = useRef<HTMLElement \| null>\(null\)/);
  assert.match(app, /mobileMenuTriggerRef\.current = event\.currentTarget/);
  assert.match(app, /mobileMenuTriggerRef\.current \?\? document\.querySelector/);
  assert.match(app, /if \(trigger\?\.isConnected\) trigger\.focus\(\)/);
});



test("Student account destinations are grouped in the main menu instead of being hidden in utilities", () => {
  assert.match(app, /\{ name: "My profile", icon: UserRound \}/);
  assert.match(app, /\{ name: "Settings", icon: Settings2 \}/);
  assert.match(app, /label: "ACCOUNT", names: \["My profile", "Settings", "Subscription"\]/);
  assert.doesNotMatch(app, /aria-label="Settings and backup"/);
  assert.match(app, /className="nav-item install-app-link"/);
});

test("MIA keeps a full-width history rail on desktop and a visible expand control when collapsed", () => {
  assert.match(miaStyles, /mia-sidebar-expanded[\s\S]*?grid-template-columns:\s*280px minmax\(0,1fr\)/);
  assert.match(miaStyles, /mia-sidebar-expanded[\s\S]*?mia-history-drawer[\s\S]*?min-width:280px/);
  assert.match(miaStyles, /mia-sidebar-collapsed \.mia-sidebar-collapse\s*\{\s*display:inline-flex!important/);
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


test("MIA fallback and normal assistant identity use the official Study Space logo asset", () => {
  assert.match(app, /mia-render-error-mark"><img className="brand-logo-image" src=\{import\.meta\.env\.BASE_URL \+ "favicon\.svg"\}/);
  assert.doesNotMatch(app, /mia-render-error-mark">Λ/);
  assert.match(mia, /mia-company-logo/);
  assert.match(mia, /favicon\.svg/);
});


test("MIA compact navigation rail hides full-width empty-history copy", () => {
  assert.match(miaStyles, /mia-sidebar-collapsed \.mia-history-empty,[\s\S]*?mia-history-section-label\s*\{\s*display:none!important/);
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
