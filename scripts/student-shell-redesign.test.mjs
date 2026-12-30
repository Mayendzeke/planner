import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/student-experience.css", import.meta.url), "utf8");
const appStyles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const navStyles = readFileSync(new URL("../src/student-navigation-premium.css", import.meta.url), "utf8");
const sidebarPolish = readFileSync(new URL("../src/student-navigation-polish.css", import.meta.url), "utf8");
const unifiedNavigation = readFileSync(new URL("../src/student-navigation-unified.css", import.meta.url), "utf8");
const miaReadability = readFileSync(new URL("../src/components/MiaReadabilityFinish.css", import.meta.url), "utf8");
const miaChat = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const appSource = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const mia = readFileSync(new URL("../src/components/MiaChat.tsx", import.meta.url), "utf8");
const mobilePolish = readFileSync(new URL("../src/mobile-experience-polish.css", import.meta.url), "utf8");

test("desktop sidebar keeps one clear collapse control and a spaced icon rail", () => {
  assert.match(app, /studyspace-sidebar-collapsed/);
  assert.match(app, /className="desktop-sidebar-toggle"/);
  assert.match(app, /aria-expanded=\{!sidebarCollapsed\}/);
  assert.match(app, /sidebarCollapsed \? "Expand left navigation" : "Collapse left navigation"/);
  assert.match(app, /setSidebarCollapsed\(value => !value\)/);
  assert.match(app, /PanelLeftClose/);
  assert.match(app, /sidebarCollapsed \? "Expand left navigation" : "Collapse left navigation"/);
  assert.match(app, /aria-label=\{sidebarCollapsed \? "Expand left navigation" : "Collapse left navigation"\}/);
  assert.match(app, /className="desktop-sidebar-toggle"/);
  assert.match(app, /className="icon-button mobile-close"/);
  assert.match(app, /aria-label="Close navigation"/);
  assert.match(app, /<ChevronLeft size=\{20\}\/>/);
  assert.doesNotMatch(app, /desktop-sidebar-reopen/);
  assert.doesNotMatch(app, /desktop-sidebar-footer-toggle/);
  assert.match(sidebarPolish, /\.nav-item\s*\{[\s\S]*?width:46px!important[\s\S]*?height:46px!important/s);
  assert.match(sidebarPolish, /\.nav-item>svg\s*\{[\s\S]*?width:20px!important[\s\S]*?height:20px!important/s);
  assert.match(sidebarPolish, /\.nav-group\s*\{[\s\S]*?gap:8px!important/s);
  assert.match(styles, /app-shell-sidebar-collapsed/);
  assert.match(styles, /width:76px/);
  assert.match(styles, /left:112px/);
});
test("Student keeps identity and account access in the sidebar without a top toolbar", () => {
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.doesNotMatch(app, /topbar-brand-home|top-avatar-button/);
  assert.match(app, /className="nav-item student-sidebar-search"/);
  assert.doesNotMatch(app, /student-sidebar-notifications/);
  assert.match(app, /className="profile-card-main"/);
  assert.doesNotMatch(app, /profile-open-icon profile-card-open/);
  assert.match(app, /className="[^"]*student-notifications-settings"/);
  assert.match(app, /<NotificationPreferencesPanel\/>/);
  assert.match(main, /mobile-experience-polish\.css/);
  assert.match(app, /className="mobile-bottom-nav"/);
  assert.match(app, /aria-label=\{mobileMenu \? "Close More menu" : "More"\}/);
});

test("route transitions are subtle and respect reduced motion", () => {
  assert.match(app, /key=\{page\} data-page=\{page\}/);
  assert.match(styles, /@keyframes studyspace-page-enter/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});

test("desktop collapse does not replace the mobile drawer or bottom navigation", () => {
  assert.match(app, /id="student-navigation-drawer"/);
  assert.match(app, /className="mobile-bottom-nav"/);
  assert.match(app, /aria-label="Quick navigation"/);
  assert.match(appStyles, /@media\(max-width:760px\)/);
  assert.match(appStyles, /@media\(max-width:760px\)[\s\S]*?desktop-sidebar-toggle[\s\S]*?display:none/);
});

test("learning pages expose contextual shortcuts without removing destinations", () => {
  assert.match(app, /page==="Learning Studio"&&<div className="welcome-actions"/);
  assert.match(app, /page==="Today's Session"&&<button type="button" className="secondary-button"/);
  for (const destination of ["Learning Studio", "Languages", "MIΛ", "Subjects", "Labs", "Study & Exams", "Study Materials & Resources", "Planner", "Timetable", "Academic Calendar", "Progress", "Messages", "Friends", "Testimonials", "Help & feedback", "Subscription"]) {
    assert.ok(app.includes('name: "' + destination + '"') || app.includes('name:"' + destination + '"') || app.includes('names: ["' + destination), "Destination remains available: " + destination);
  }
});

test("dashboard launchpad groups learning, resources, planning and assessment destinations", () => {
  for (const label of ["Choose your next step", "Learning Studio", "Ask MIΛ", "My subjects", "Resources", "Study planner", "Timetable", "Assessments", "My progress", "Messages"]) {
    assert.ok(app.includes(label), "Missing dashboard shortcut: " + label);
  }
  assert.match(app, /dashboard-shortcut-grid/);
  assert.match(styles, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(appStyles, /@media\(max-width:1120px\)/);
  assert.match(appStyles, /@media\(max-width:760px\)/);
  assert.match(appStyles, /@media\(max-width:420px\)/);
});

test("learning workspace headers include the new language studio", () => {
  assert.ok(app.includes('page==="Learning Studio"?"Your learning studio."'));
  assert.ok(app.includes('page==="Languages"?"Grow your language skills."'));
  assert.ok(app.includes('Practise SiSwati vocabulary, grammar, reading, writing'));
  assert.ok(app.includes('Study, practise, build visual understanding'));
  assert.ok(app.includes('Manage reminders, privacy, account security and backups. The same clear Study Space design is used throughout your workspace.'));
  assert.ok(app.includes('student-appearance-card'));
  assert.ok(app.includes('Study Space 3D'));
  assert.match(app, /page==="Languages"&&<LanguageLearningHub onStartPractice=\{startMiaWithPrompt\} educationLevel=/);
  assert.match(app, /onOpenProfile=\{\(\)=>navigateToPage\("My profile"\)\}/);
});

test("shared page controls use Study Space purple tokens and accessible theme surfaces", () => {
  assert.match(styles, /--brand-button-text/);
  assert.ok(styles.includes(".app-shell:not(.app-shell-mia)"));
  assert.match(styles, /background:var\(--panel-strong\)/);
  assert.match(styles, /\.study-exams-tabs/);
  assert.match(styles, /\.student-message-layout/);
  assert.match(styles, /\.student-feedback-page/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});

test("dense workspaces retain responsive and touch-scroll layouts", () => {
  assert.match(styles, /\.timetable-grid-scroll/);
  assert.match(styles, /overflow-x:auto/);
  assert.match(styles, /@media\(min-width:761px\) and \(max-width:1000px\)/);
  assert.match(appStyles, /@media\(max-width:760px\)/);
});

test("MIΛ fills the viewport with a permanent companion rail and one system menu", () => {
  const viewport = readFileSync(new URL("../src/components/MiaViewportPolish.css", import.meta.url), "utf8");
  assert.match(mia, /className="mia-history-drawer"/);
  assert.match(mia, /Search conversations/);
  assert.match(mia, /className="mia-header-new-chat"/);
  assert.doesNotMatch(mia, /mia-history-new|mia-navigation-menu|mia-sidebar-collapse|navigationOpenLocal/);
  assert.match(viewport, /height:100dvh!important/);
  assert.match(viewport, /grid-template-columns:270px minmax\(0,1fr\)!important/);
  assert.match(viewport, /border-radius:22px!important/);
  assert.match(viewport, /font-size:14px!important/);
  assert.match(viewport, /overflow-y:auto!important/);
  assert.match(viewport, /\.app-shell-mia\.app-shell-sidebar-collapsed>\.sidebar \.desktop-sidebar-toggle\{[\s\S]*?display:grid!important/);
  assert.match(viewport, /Desktop placement belongs to the Student app grid/);
  assert.match(viewport, /\.app-shell-mia > \.main-area\.main-area-mia\{[\s\S]*?position:relative!important[\s\S]*?grid-column:2!important/);
  assert.match(viewport, /\.app-shell-mia\.app-shell-sidebar-collapsed>\.main-area\.main-area-mia\{\s*left:auto!important/);
  assert.doesNotMatch(viewport, /transition:left 420ms/, "MIΛ must not animate the entire workspace across the viewport.");
  assert.match(viewport, /\.app-shell-mia,[\s\S]*?transition: none !important/);
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.match(viewport, /display:none!important/);
});

test("language studio provides official SiSwati routes and guards its source accuracy", () => {
  const hub = readFileSync(new URL("../src/components/LanguageLearningHub.tsx", import.meta.url), "utf8");
  const catalog = readFileSync(new URL("../src/lib/languageSyllabusCatalog.ts", import.meta.url), "utf8");
  const hubStyles = readFileSync(new URL("../src/components/LanguageLearningHub.css", import.meta.url), "utf8");
  assert.match(catalog, /EGCSE First Language SiSwati · Forms 4–5 · 6870/);
  assert.match(catalog, /EGCSE SiSwati as a Second Language · Forms 4–5 · 6871/);
  assert.match(catalog, /2027–2029/);
  assert.match(catalog, /status: "official-pdf"/);
  assert.match(catalog, /examscouncil\.org\.sz/);
  assert.match(hub, /Do not claim to have read a full PDF/);
  assert.match(hub, /do not invent current prescribed texts/);
  assert.match(hub, /onStartPractice\(prompt\)/);
  assert.match(hubStyles, /language-skill-grid/);
  assert.match(hubStyles, /@media\s*\(max-width:\s*760px\)/);
});

test("browser-side learning UI contains no provider API secrets", () => {
  const frontend = app + readFileSync(new URL("../src/components/LanguageLearningHub.tsx", import.meta.url), "utf8");
  assert.ok(!frontend.includes("CLOUDFLARE_API_TOKEN"));
  assert.ok(!frontend.includes("GEMINI_API_KEY"));
  assert.ok(!frontend.includes("SUPABASE_SERVICE_ROLE_KEY"));
});

test("expanded student navigation keeps its destination list scrollable", () => {
  assert.match(styles, /\.sidebar-nav-slot\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(styles, /\.sidebar-nav-slot\s*\{[^}]*min-height:\s*0/s);
});

test("SiSwati learning supports the four language skills and the official 6871 paper weighting", () => {
  const catalog = readFileSync(new URL("../src/lib/languageSyllabusCatalog.ts", import.meta.url), "utf8");
  const hub = readFileSync(new URL("../src/components/LanguageLearningHub.tsx", import.meta.url), "utf8");
  assert.match(catalog, /reading reports, articles, advertisements and instructions/);
  assert.match(catalog, /summary and directed writing/);
  assert.match(catalog, /listening comprehension/);
  assert.match(catalog, /spoken interaction and description/);
  assert.match(catalog, /Paper 1 Reading and Directed Writing \(2 hours 15 minutes, 50%\)/);
  assert.match(catalog, /Paper 2 Listening \(about 45 minutes, 25%\)/);
  assert.match(catalog, /Paper 3 Speaking \(about 15 minutes, 25%\)/);
  assert.match(hub, /selectedSyllabus\.assessment/);
  assert.match(hub, /selectedSyllabus\.coverage/);
});


test("desktop sidebar motion reflows the workspace and retains the liquid-glass finish", () => {
  assert.match(appStyles, /grid-template-columns:\s*minmax\(0,\s*264px\)\s*minmax\(0,\s*1fr\)/);
  assert.match(appStyles, /grid-template-columns:\s*minmax\(0,\s*82px\)\s*minmax\(0,\s*1fr\)/);
  assert.match(appStyles, /grid-template-columns\s+420ms cubic-bezier/);
  assert.match(appStyles, /min-width:\s*0/);
  assert.match(appStyles, /backdrop-filter:\s*blur\(30px\) saturate\(165%\)/);
  assert.match(appStyles, /studyspace-glass-drift/);
  assert.match(appStyles, /prefers-reduced-motion:\s*reduce/);
  assert.match(appStyles, /visibility 0s linear 340ms/);
});


test("sidebar shows exactly one close control at each responsive breakpoint", () => {
  assert.match(app, /className="desktop-sidebar-toggle"/);
  assert.match(app, /className="icon-button mobile-close"/);
  assert.match(app, /className="icon-button mobile-close"/);
  assert.match(appStyles, /@media \(min-width: 761px\)[\s\S]*?\.app-shell > \.sidebar \.mobile-close \{ display: none !important; \}/);
  assert.match(appStyles, /@media\(max-width:760px\)[\s\S]*?desktop-sidebar-toggle[\s\S]*?display:none/);
});


test("mobile drawer returns to its off-canvas position without shifting the page", () => {
  assert.match(appStyles, /\.app-shell > \.sidebar\.glass-panel\s*\{[^}]*transform:\s*translate3d\(-105%,\s*0,\s*0\)/s);
  assert.match(appStyles, /\.app-shell > \.sidebar\.glass-panel\.sidebar-open\s*\{\s*transform:\s*translate3d\(0,\s*0,\s*0\)/);
  assert.match(appStyles, /transition:\s*transform 320ms cubic-bezier/);
  assert.match(appStyles, /\.app-shell > \.main-area\s*\{[^}]*width:\s*100%/s);
});

test("MIΛ component styling cannot mutate the shared sidebar footer", () => {
  assert.doesNotMatch(miaReadability, /\.app-shell\s*>\s*\.sidebar|sidebar-bottom|install-app-link|offline-status/);
});

test("the install and sync footer is one rounded sidebar utility card across Student and MIΛ", () => {
  assert.match(unifiedNavigation, /\.app-shell > #student-navigation-drawer > \.sidebar-bottom\s*\{[\s\S]*?border-radius:\s*18px\s*!important/);
  assert.match(unifiedNavigation, /\.sidebar-bottom > \.install-app-link\s*\{[\s\S]*?border-radius:\s*13px\s*!important/);
  assert.match(unifiedNavigation, /\.sidebar-bottom > \.offline-status\s*\{[\s\S]*?border-top:\s*1px solid/);
  assert.match(unifiedNavigation, /\.app-shell-sidebar-collapsed > #student-navigation-drawer > \.sidebar-bottom > \.install-app-link > span/);
  assert.match(sidebarPolish, /@media\(max-width:760px\)[\s\S]*?\.app-shell > \.sidebar > \.sidebar-bottom/);
});

test("mobile visual effects degrade gracefully for older or constrained browsers", () => {
  assert.match(appStyles, /@supports not \(backdrop-filter:\s*blur\(1px\)\)/);
  assert.match(appStyles, /@media\s*\(max-width:\s*760px\)[\s\S]*?backdrop-filter:\s*blur\(8px\)/);
  assert.match(appStyles, /@media\s*\(prefers-reduced-transparency:\s*reduce\)/);
  assert.doesNotMatch(appStyles, /\.app-shell > \.sidebar\.glass-panel\s*\{[^}]*will-change:\s*transform/s);
});


test("heavy student workspaces remain on-demand and recover from stale route chunks", () => {
  for (const component of ["StudentLibrary", "LearningStudio", "MiaChat", "LanguageLearningHub", "StudentTimetable", "StudentMessagesPage", "StudentFriendsPage"]) {
    const remainsLazyAndRecoverable = component === "MiaChat"
      ? /const MiaChat = lazy\(loadMiaChatModule\)/.test(app) && /miaChatModulePromise = recoverableLazyImport\(/.test(app)
      : app.includes(`lazy(() => recoverableLazyImport(() => import("./components/${component}"),`);
    assert.ok(
      remainsLazyAndRecoverable,
      `${component} must remain lazy-loaded with stale-chunk recovery`,
    );
  }
  assert.match(app, /<Suspense fallback=/);
  assert.match(app, /notification-loading/);
});

test("PWA precaches the PDF worker while keeping larger optional learning engines on-demand", () => {
  const pwa = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
  assert.match(pwa, /globIgnores:/);
  assert.doesNotMatch(pwa, /pdf\.worker\.min-/);
  assert.match(pwa, /pptx_wasm_bg-/);
  assert.match(pwa, /region-map-atlas-/);
  assert.match(pwa, /studyspace-on-demand-code/);
  assert.match(pwa, /studyspace-learning-engines/);
});


test("older Android browser fallback retains readable glass surfaces without color-mix", () => {
  assert.match(appStyles, /@supports not \(color:\s*color-mix\(in srgb, white, black\)\)/);
  assert.match(appStyles, /background-color:\s*var\(--panel-strong\) !important/);
  assert.match(appStyles, /\.app-shell \.nav-item\.active\s*\{[^}]*background:\s*rgba\(169,154,251/);
});


test("mobile glass rendering limits backdrop blur to navigation surfaces", () => {
  assert.match(appStyles, /\.app-shell \[class\*="card"\]:not\(\.sidebar\)/);
  assert.match(appStyles, /\.student-access-card,[\s\S]*?backdrop-filter:\s*none !important/);
  assert.match(appStyles, /\.app-shell > \.sidebar\.glass-panel\s*\{[^}]*backdrop-filter:\s*none !important/s);
  assert.match(appStyles, /\.mobile-bottom-nav\s*\{[\s\S]*?backdrop-filter:\s*blur\(8px\)/);
  assert.match(appStyles, /\.onboarding-glow,[\s\S]*?display:\s*none !important/);
});

test("the brand and account identity stay in the sidebar on desktop and mobile", () => {
  assert.match(main, /import "\.\/student-navigation-premium\.css"/);
  assert.match(app, /className="nav-label">STUDY/);
  assert.match(navStyles, /nav-label::after/);
  assert.match(navStyles, /brand-home-link > div:last-child[\s\S]*?transition:/);
  assert.doesNotMatch(app, /<header className="topbar"/);
  const start = app.indexOf('<aside id="student-navigation-drawer"');
  const end = app.indexOf("</aside>", start);
  const sidebar = app.slice(start, end);
  assert.match(sidebar, /brand-logo-image/);
  assert.ok(sidebar.includes('className="desktop-sidebar-toggle"'));
  assert.ok(sidebar.includes("sidebar-panel-icon is-expanded"));
  assert.ok(sidebar.includes("<PanelLeftClose size={18}"));
  assert.match(sidebar, /mobile-close[\s\S]*?<ChevronLeft size=\{20\}/);
  assert.match(sidebar, /className="profile-card-main"/);
  assert.match(app, /className="mobile-bottom-nav"/);
  assert.match(navStyles, /@media \(max-width: 760px\)[\s\S]*?mobile-bottom-nav/);
});


test("the workspace uses one responsive grid without a redundant toolbar", () => {
  assert.match(navStyles, /grid-template-columns: minmax\(0, 264px\) minmax\(0, 1fr\)/);
  assert.match(navStyles, /grid-template-columns: 76px minmax\(0, 1fr\)/);
  assert.match(navStyles, /\.app-shell:not\(\.app-shell-mia\) > \.main-area[\s\S]*?margin: 0 !important/);
  assert.match(navStyles, /\.app-shell:not\(\.app-shell-mia\) > \.main-area > \.page-content/);
  assert.match(app, /className="mobile-bottom-nav"/);
  assert.doesNotMatch(app, /<header className="topbar"/);
  assert.match(navStyles, /@media \(max-width: 760px\)[\s\S]*?display: block !important/);
  assert.match(navStyles, /safe-area-inset-bottom/);
});





const referralPage = readFileSync(new URL("../src/components/StudentReferralPage.tsx", import.meta.url), "utf8");
const referralStyles = readFileSync(new URL("../src/components/StudentReferralPage.css", import.meta.url), "utf8");
const referralMigration = readFileSync(new URL("../supabase/migrations/20261204212002_studyspace_referral_surprise_rewards.sql", import.meta.url), "utf8");
const referralExpiryMigration = readFileSync(new URL("../supabase/migrations/20261204212215_studyspace_referral_access_reward_expiry_once.sql", import.meta.url), "utf8");
const referralSecureMigration = readFileSync(new URL("../supabase/migrations/20261204212521_studyspace_secure_referral_reward_draw.sql", import.meta.url), "utf8");

test("referrals are discoverable from the dashboard and the main navigation", () => {
  assert.match(app, /"Rewards & referrals"/);
  assert.match(app, /label: "PROGRESS", names: \["Progress", "My Level & Badges", "Rewards & referrals"\]/);
  assert.match(app, /Invite a study partner\. Both learners receive a reward\./);
  assert.match(app, /page==="Rewards & referrals"&&<StudentReferralPage\/>/);
  assert.match(app, /dashboard-referral-promo/);
});

test("referral centre shares codes, accepts invite links and displays the reward history", () => {
  assert.match(referralPage, /get_or_create_studyspace_referral_code/);
  assert.match(referralPage, /claim_studyspace_referral_code/);
  assert.match(referralPage, /new URLSearchParams\(window\.location\.search\)/);
  assert.match(referralPage, /navigator\.share/);
  assert.match(referralPage, /student_referral_rewards/);
  assert.match(referralPage, /30 days/);
  assert.match(referralPage, /1,000 XP/);
  assert.match(referralStyles, /@media\(max-width:760px\)/);
  assert.match(referralStyles, /@media\(max-width:420px\)/);
});

test("referral surprise rewards are server-selected, idempotent and protected by RLS", () => {
  assert.match(referralMigration, /enable row level security/i);
  assert.match(referralMigration, /student_referral_rewards_read_own/);
  assert.match(referralMigration, /unique \(referral_id, learner_id\)/i);
  assert.match(referralMigration, /floor\(random\(\) \* 100\)/i);
  assert.match(referralMigration, /v_reward_value := 30/);
  assert.match(referralMigration, /v_reward_value := 300/);
  assert.match(referralMigration, /v_reward_value := 500/);
  assert.match(referralMigration, /v_reward_value := 1000/);
  assert.match(referralMigration, /referral_access_bonus_days/);
  assert.match(referralMigration, /revoke all on public\.student_referral_rewards from anon, authenticated/i);
});

test("mobile notification loading never renders a blank suspense placeholder", () => {
  assert.match(app, /fallback=\{<span className="notification-loading" role="status">Loading notifications…<\/span>\}/);
});



test("complimentary referral access extends the current expiry once instead of becoming a permanent renewal multiplier", () => {
  assert.match(referralExpiryMigration, /subscription_expires_at\s*=\s*greatest\(coalesce\(subscription_expires_at, now\(\)\), now\(\)\)\s*\+ make_interval/i);
  assert.match(referralExpiryMigration, /trial_expires_at\s*=\s*greatest\(coalesce\(trial_expires_at, now\(\)\), now\(\)\)\s*\+ make_interval/i);
  assert.match(referralExpiryMigration, /drop column if exists referral_access_bonus_days/i);
  assert.doesNotMatch(referralExpiryMigration, /referral_access_bonus_days\s*\+\s*v_reward_value/i);
});

test("incoming referral links are captured after mount and removed from the address bar", () => {
  assert.doesNotMatch(referralPage, /useState\(readPendingCode\)/);
  assert.match(referralPage, /useEffect\(\(\) => \{[\s\S]*?readPendingCode\(\)[\s\S]*?history\.replaceState/);
  assert.match(referralPage, /pendingClaimStarted\.current/);
});

test("referral reward selection uses cryptographic randomness and only the published prizes", () => {
  assert.match(referralSecureMigration, /extensions\.gen_random_bytes\(4\)/);
  assert.match(referralSecureMigration, /4294967200/);
  assert.match(referralSecureMigration, /reward_value in \(300, 500, 1000\)/);
  assert.match(referralSecureMigration, /reward_type = 'access_days' and reward_value = 30/);
  assert.match(referralPage, /10% chance/);
  assert.match(referralPage, /45% chance/);
  assert.match(referralPage, /30% chance/);
  assert.match(referralPage, /15% chance/);
});

test("referral query links survive registration and sign-in redirects", () => {
  assert.match(app, /studyspace-pending-referral-code/);
  assert.match(app, /new URLSearchParams\(window\.location\.search\)/);
  assert.match(app, /localStorage\.setItem\("studyspace-pending-referral-code", incoming\)/);
  assert.match(app, /history\.replaceState/);
});


test("workspace route changes reset stale document and nested scroll positions", () => {
  assert.match(app, /const mainAreaRef = useRef<HTMLElement \| null>\(null\)/);
  assert.match(app, /window\.history\.scrollRestoration = "manual"/);
  assert.match(app, /mainAreaRef\.current\?\.scrollTo\(\{ top: 0, left: 0, behavior: "auto" \}\)/);
  assert.match(app, /ref=\{mainAreaRef\} className=\{"main-area"/);
});

test("the first viewport is compact and the sticky toolbar does not force costly blur during scroll", () => {
  assert.match(navStyles, /html\s*\{\s*scroll-behavior:\s*auto !important;/);
  assert.match(navStyles, /\.app-shell:not\(\.app-shell-mia\) > \.main-area > \.topbar\s*\{[\s\S]*?height: 56px !important;[\s\S]*?backdrop-filter: none !important;/);
  assert.match(navStyles, /\.app-shell:not\(\.app-shell-mia\) > \.main-area > \.page-content\s*\{\s*padding-top: 12px !important;/);
  assert.match(navStyles, /@media \(max-width: 760px\)[\s\S]*?height: 54px !important;[\s\S]*?padding-top: 9px !important;/);
});

test("MIΛ uses its own wordmark and functional icons instead of sparkle decoration", () => {
  assert.doesNotMatch(miaChat, /\bSparkles\b|✨/);
  assert.match(miaChat, /<BookOpen size=\{16\}\/>/);
  assert.match(miaChat, /icon: Code2/);
  assert.match(miaReadability, /\.mia-message-avatar\{[\s\S]*?background:#0A1931!important/);
});

test("Student shell avoids decorative sparkle icons and redundant workspace eyebrows", () => {
  assert.doesNotMatch(appSource, /\bSparkles\b|✨/);
  assert.doesNotMatch(appSource, /YOUR PERSONAL STUDY SPACE/);
});

test("MIΛ uses direct study copy and restrained navy surfaces", () => {
  assert.match(appSource, /STUDENT/);
  assert.match(miaChat, /STUDY SPACE TUTOR/);
  assert.match(miaChat, /I can help with/);
  assert.match(miaChat, /More study tools/);
  assert.doesNotMatch(miaChat, /personal learning companion|YOUR PERSONAL LEARNING SPACE|StudySpace account|Explore more study tools/);
  assert.match(miaReadability, /\.mia-chat-main\{[\s\S]*?background:#0A1B34!important/);
  assert.match(miaReadability, /\.mia-start-hero::after\{display:none!important\}/);
  assert.match(miaReadability, /\.mia-header-new-chat,[\s\S]*?background:#665AB8!important/);
});
