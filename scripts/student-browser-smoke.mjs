import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { PDFDocument, rgb } from "pdf-lib";
import { zipSync, strToU8 } from "fflate";

const previewUrl = "http://localhost:4173/planner/";
const supabaseUrl = process.env.VITE_SUPABASE_URL || "https://tibcoottzstnqkfpwabk.supabase.co";
const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
const learnerId = "4d4ca4a1-4c45-4a3e-a5d6-8ebc10f73b15";
const nowSeconds = Math.floor(Date.now() / 1000);
const user = {
  id: learnerId,
  aud: "authenticated",
  role: "authenticated",
  email: "browser-qa@studyspace.invalid",
  email_confirmed_at: new Date().toISOString(),
  phone: "",
  app_metadata: { provider: "email", providers: ["email"], must_change_password: false },
  user_metadata: { full_name: "StudySpace QA Learner", preferred_name: "QA Learner" },
  identities: [],
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const accessToken = [
  encode({ alg: "HS256", typ: "JWT" }),
  encode({
    sub: learnerId,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    iat: nowSeconds,
    exp: nowSeconds + 7200,
  }),
  "browser-smoke-signature",
].join(".");
const session = {
  access_token: accessToken,
  refresh_token: "browser-smoke-refresh-token",
  token_type: "bearer",
  expires_in: 7200,
  expires_at: nowSeconds + 7200,
  user,
};

const profile = {
  id: learnerId,
  role: "student",
  student_id: "STU-QA123456",
  account_status: "active",
  date_of_birth: "2000-01-01",
  subscription_tier: "Monthly",
  subscription_expires_at: "2099-12-31T23:59:59.000Z",
  trial_started_at: null,
  trial_expires_at: null,
  trial_reminder_shown_at: null,
  terms_accepted_at: "2026-11-24T10:00:00.000Z",
  terms_version: "2026-11-24-v9",
  full_name: "StudySpace QA Learner",
  preferred_name: "QA Learner",
  country: "Eswatini",
  institution: "StudySpace QA School",
  course: "",
  education_level: "Secondary High",
  institution_type: "School",
  qualification_level: "",
  grade: "Form 4",
  curriculum: "Eswatini",
  academic_year: "2026",
  avatar_path: null,
  sex: "male",
  profile_setup_dismissed_at: null,
};
const goal = {
  learner_id: learnerId,
  goal_text: "Improve my marks",
  target_mark: 80,
  weekly_hours: 8,
  preferred_days: ["Saturday", "Sunday"],
};
const subjects = [
  { learner_id: learnerId, name: "Mathematics" },
  { learner_id: learnerId, name: "English" },
];

async function waitForPreview(server) {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error("Vite preview exited before it became ready.");
    try {
      const response = await fetch(previewUrl);
      if (response.ok) return;
    } catch {
      // The preview server is still starting.
    }
    await delay(500);
  }
  throw new Error("Vite preview did not become ready within 45 seconds.");
}

async function main() {
  const server = spawn("npm", ["run", "preview", "--", "--host", "localhost", "--port", "4173", "--strictPort"], {
    stdio: "inherit",
    env: process.env,
  });
  let browser;

  try {
    await waitForPreview(server);
    browser = await chromium.launch({ headless: true });

    // Verify the unauthenticated entry and splash independently of the
    // authenticated Student/MIΛ regression flow below.
    const entryContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      serviceWorkers: "block",
      reducedMotion: "reduce",
    });
    await entryContext.addInitScript(() => {
      window.localStorage.setItem("studyspace-theme", "dark");
    });
    await entryContext.route("**/*", async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.origin !== supabaseUrl) {
        await route.continue();
        return;
      }
      if (requestUrl.pathname === "/auth/v1/user") {
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ code: "session_not_found", message: "No active Student session." }),
        });
        return;
      }
      if (requestUrl.pathname.startsWith("/rest/v1/")) {
        await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
        return;
      }
      if (requestUrl.pathname.startsWith("/functions/v1/")) {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true }) });
        return;
      }
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });

    const entryPage = await entryContext.newPage();
    await entryPage.goto(previewUrl, { waitUntil: "domcontentloaded" });
    await entryPage.locator(".studyspace-splash-wordmark").waitFor({ state: "visible", timeout: 12_000 });
    for (const selector of [
      ".studyspace-splash-logo-stage",
      ".studyspace-splash-app-name",
      ".studyspace-splash-divider",
      ".studyspace-splash-welcome",
      ".studyspace-splash-tagline",
      ".studyspace-daily-content-label",
      ".studyspace-daily-content p",
      ".studyspace-consortium-credit",
    ]) {
      assert.equal(await entryPage.locator(selector).isVisible(), true, "The restored splash element must be visible: " + selector);
    }
    const restoredQuote = await entryPage.locator(".studyspace-daily-content p").innerText();
    assert.ok(restoredQuote.trim().length > 20, "The daily quote should contain the restored daily content.");
    await entryPage.waitForFunction(() => {
      const quote = document.querySelector(".studyspace-daily-content p");
      return Boolean(quote && Number.parseFloat(getComputedStyle(quote).opacity) >= 0.99);
    });
    const quoteFullyVisibleAt = Date.now();
    await entryPage.screenshot({
      path: "artifacts/mia-responsive/student-splash-desktop.png",
      fullPage: false,
      animations: "disabled",
    });

    await entryPage.locator(".sa-page:not(.sa-page-single)").waitFor({ state: "visible", timeout: 20_000 });
    assert.ok(Date.now() - quoteFullyVisibleAt >= 8_000,
      "Students must have at least eight seconds to read the fully displayed daily quote before the access screen appears.");

    const measureDesktopAccess = async () => entryPage.locator(".sa-split").evaluate((root) => {
      const box = (selector) => {
        const element = root.querySelector(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          x: rect.x, y: rect.y, width: rect.width, height: rect.height,
          visible: rect.width > 0 && rect.height > 0 && style.display !== "none",
          background: style.backgroundImage + " " + style.backgroundColor,
          shadow: style.boxShadow,
        };
      };
      const accessTabs = document.querySelector(".sa-tabs");
      return {
        display: getComputedStyle(root).display,
        signIn: box(".sa-pane-in"),
        enrol: box(".sa-pane-up"),
        seam: box(".sa-seam"),
        tabsDisplay: accessTabs ? getComputedStyle(accessTabs).display : "missing",
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
      };
    });

    const desktopAccess = await measureDesktopAccess();
    assert.equal(desktopAccess.display, "grid", "Desktop access must use the split-panel layout.");
    assert.ok(desktopAccess.signIn?.visible && desktopAccess.enrol?.visible,
      "Desktop must show both Sign in and Create account panels: " + JSON.stringify(desktopAccess));
    assert.ok(
      Math.abs(desktopAccess.signIn.y - desktopAccess.enrol.y) <= 1
        && desktopAccess.enrol.x >= desktopAccess.signIn.x + desktopAccess.signIn.width,
      "Sign in and Create account panels must sit side by side: " + JSON.stringify(desktopAccess),
    );
    assert.ok(desktopAccess.signIn.width >= 420 && desktopAccess.enrol.width >= 420,
      "Both desktop panels must have enough room for their fields: " + JSON.stringify(desktopAccess));
    assert.equal(desktopAccess.tabsDisplay, "none", "Desktop uses both panels rather than the phone tab bar.");
    assert.ok(desktopAccess.signIn.shadow !== "none" && desktopAccess.enrol.shadow !== "none",
      "Both desktop panels must retain their raised neumorphic surfaces.");
    assert.ok(desktopAccess.documentWidth <= desktopAccess.viewportWidth,
      "Desktop access must not overflow horizontally.");
    await entryPage.screenshot({
      path: "artifacts/mia-responsive/student-access-desktop.png",
      fullPage: true,
      animations: "disabled",
    });

    // Keep two credential contexts independent, as both forms are visible on desktop.
    await entryPage.locator('#sa-pane-in input[autocomplete="username"]').fill("STU-AB12CD34");
    await entryPage.locator('#sa-pane-in input[autocomplete="current-password"]').fill("signin-secret-only");
    await entryPage.locator('#sa-pane-up input[autocomplete="name"]').fill("QA Registration Learner");

    // Tablet and phone layouts collapse to one raised card with accessible tabs.
    await entryPage.setViewportSize({ width: 820, height: 1180 });
    await entryPage.locator(".sa-tabs").waitFor({ state: "visible" });
    const tabletAccess = await entryPage.evaluate(() => {
      const tabs = document.querySelector(".sa-tabs");
      const signIn = document.querySelector(".sa-pane-in");
      const enrol = document.querySelector(".sa-pane-up");
      const visible = (element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(element).display !== "none";
      };
      return {
        tabDisplay: tabs ? getComputedStyle(tabs).display : "missing",
        tabCount: tabs?.querySelectorAll('[role="tab"]').length ?? 0,
        signInVisible: visible(signIn),
        enrolVisible: visible(enrol),
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
      };
    });
    assert.equal(tabletAccess.tabDisplay, "grid", "Tablet access must expose the tab switcher.");
    assert.equal(tabletAccess.tabCount, 2, "Both access tabs must be present.");
    assert.ok(tabletAccess.signInVisible && !tabletAccess.enrolVisible,
      "The tablet must show only the selected Sign in card: " + JSON.stringify(tabletAccess));
    assert.ok(tabletAccess.documentWidth <= tabletAccess.viewportWidth,
      "Tablet access must not overflow horizontally.");
    await entryPage.screenshot({
      path: "artifacts/mia-responsive/student-access-tablet.png",
      fullPage: true,
      animations: "disabled",
    });

    await entryPage.locator("#sa-tab-up").click();
    await entryPage.waitForFunction(() => document.querySelector(".sa-page")?.getAttribute("data-mode") === "enrol");
    assert.equal(await entryPage.locator("#sa-tab-up").getAttribute("aria-selected"), "true");
    assert.equal(await entryPage.locator("#sa-tab-in").getAttribute("aria-selected"), "false");
    assert.equal(await entryPage.locator(".sa-pane-up").isVisible(), true);
    assert.equal(await entryPage.locator(".sa-pane-in").isVisible(), false);
    assert.equal(await entryPage.locator('#sa-pane-up input[autocomplete="name"]').inputValue(), "QA Registration Learner",
      "Registration data must remain in its own form while switching tabs.");

    // Verify phone-sized controls fit without horizontal scrolling.
    await entryPage.setViewportSize({ width: 320, height: 740 });
    const mobileTabs = await entryPage.locator(".sa-tabs").evaluate((root) => {
      const buttons = [...root.querySelectorAll('[role="tab"]')].map((button) => {
        const rect = button.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, visible: getComputedStyle(button).display !== "none" };
      });
      const overflowing = [...document.querySelectorAll("body *")].map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className: typeof element.className === "string" ? element.className : "",
          right: Math.round(rect.right),
          width: Math.round(rect.width),
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
        };
      }).filter((element) => element.right > window.innerWidth + 1 || element.scrollWidth > element.clientWidth + 1)
        .sort((a, b) => b.right - a.right).slice(0, 12);
      return {
        display: getComputedStyle(root).display,
        buttons,
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        overflowing,
      };
    });
    assert.equal(mobileTabs.buttons.length, 2);
    assert.ok(mobileTabs.buttons.every((button) => button.visible && button.width >= 100 && button.height >= 48),
      "Phone tabs must remain usable touch targets: " + JSON.stringify(mobileTabs));
    assert.ok(
      Math.abs(mobileTabs.buttons[0].y - mobileTabs.buttons[1].y) <= 1
        && mobileTabs.buttons[1].x >= mobileTabs.buttons[0].x + mobileTabs.buttons[0].width - 1,
      "Sign in and Create account tabs must sit side by side on phones: " + JSON.stringify(mobileTabs),
    );
    assert.ok(mobileTabs.documentWidth <= mobileTabs.viewportWidth,
      "The redesigned access screen must not overflow horizontally at 320px: " + JSON.stringify(mobileTabs));
    await entryPage.screenshot({
      path: "artifacts/mia-responsive/student-access-registration-mobile-320.png",
      fullPage: true,
      animations: "disabled",
    });

    await entryPage.locator("#sa-tab-in").click();
    await entryPage.waitForFunction(() => document.querySelector(".sa-page")?.getAttribute("data-mode") === "signin");
    assert.equal(await entryPage.locator("#sa-pane-in input[autocomplete='username']").inputValue(), "STU-AB12CD34",
      "Sign-in Student ID must remain separate from registration details.");
    assert.equal(await entryPage.locator("#sa-pane-in input[autocomplete='current-password']").inputValue(), "signin-secret-only",
      "Sign-in password must remain separate from the registration password.");
    assert.ok(await entryPage.locator(".sa-pane-in").isVisible() && !(await entryPage.locator(".sa-pane-up").isVisible()));
    await entryPage.screenshot({
      path: "artifacts/mia-responsive/student-access-signin-mobile-320.png",
      fullPage: true,
      animations: "disabled",
    });
    await entryContext.close();
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      serviceWorkers: "allow",
      reducedMotion: "reduce",
    });

    await context.addInitScript(({ storageKey, persistedSession }) => {
      window.localStorage.setItem(storageKey, JSON.stringify(persistedSession));
      window.localStorage.setItem("studyspace-theme", "dark");
      window.localStorage.setItem("studyspace-sidebar-collapsed", "false");
    }, {
      storageKey: `sb-${projectRef}-auth-token`,
      persistedSession: session,
    });

    await context.route("**/*", async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.origin !== supabaseUrl) {
        await route.continue();
        return;
      }

      const path = requestUrl.pathname;
      const method = route.request().method();

      if (path === "/auth/v1/user") {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user) });
        return;
      }
      if (path === "/rest/v1/profiles") {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(profile) });
        return;
      }
      if (path === "/rest/v1/student_goals") {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(goal) });
        return;
      }
      if (path === "/rest/v1/student_subjects") {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(subjects) });
        return;
      }
      if (path.startsWith("/rest/v1/rpc/")) {
        const rpcName = path.split("/").pop();
        let rpcData = null;
        if (rpcName === "get_studyspace_game_catalog_with_availability") {
          const scored = [
            ["target_24", "Target 24", "Use four numbers and arithmetic operations to reach 24."],
            ["mental_math_sprint", "Mental Math Sprint", "Solve a short calculation accurately."],
            ["number_sequence_runner", "Number Sequence Runner", "Find the missing number in a pattern."],
            ["grid_match", "Grid Match", "Match each calculation to its correct result."],
            ["the_rescue", "The Rescue", "Reveal a hidden word by choosing letters carefully."],
            ["word_snap", "Word Snap", "Match a word with its closest meaning."],
            ["context_clues", "Context Clues", "Use a sentence to infer a word's meaning."],
            ["spelling_bee", "Spelling Bee", "Spell the word that matches the clue."],
            ["time_anchor", "Time Anchor", "Read a clock and enter the correct time."],
            ["who_am_i", "Who Am I?", "Identify a concept from its clues."],
            ["memory_match", "Memory Match", "Remember positions and match each pair."],
            ["science_sorter", "Science Sorter", "Sort examples into science categories."],
          ].map(([game_key,title,description]) => ({game_key,title,description,game_mode:"scored",content_language:"English",has_approved_content:false}));
          rpcData = [...scored,
            {game_key:"digital_charades",title:"Digital Charades",description:"Act out prompts on one shared device.",game_mode:"local_only",content_language:"English",has_approved_content:false},
            {game_key:"taboo_trivia",title:"Taboo Trivia",description:"Describe a word without its restricted clues.",game_mode:"local_only",content_language:"English",has_approved_content:false},
          ];
        } else if (rpcName === "get_studyspace_gamification_summary") {
          rpcData = [{total_xp:240,level:2,level_title:"Explorer",xp_into_level:140,xp_for_next_level:300,current_streak:4,longest_streak:9}];
        } else if (rpcName === "get_studyspace_my_badges") {
          rpcData = [{badge_key:"first_steps",display_name:"First Steps",description:"Earn your first 10 XP.",awarded_at:"2026-12-01T10:00:00.000Z"}];
        } else if (rpcName === "get_studyspace_leaderboard_visibility") {
          rpcData = false;
        } else if (rpcName === "set_studyspace_leaderboard_visibility") {
          rpcData = Boolean(route.request().postDataJSON()?.p_is_visible);
        } else if (rpcName === "get_studyspace_leaderboard") {
          rpcData = [
            {rank:1,display_name:"QA Learner",institution:"StudySpace QA School",total_xp:240,level:2},
            {rank:2,display_name:"Lerato",institution:"School A",total_xp:180,level:2},
          ];
        } else if (rpcName === "start_studyspace_game") {
          const request = route.request().postDataJSON() || {};
          const gameKey = request.p_game_key || "target_24";
          const challenge = gameKey === "target_24"
            ? {answer_type:"accepted_expression",target:24,numbers:[1,2,3,4],instruction:"Use each number once to make 24."}
            : {answer_type:"number",prompt:"Calculate: 23 × 4 − 12",instruction:"Enter one number."};
          rpcData = [{
            session_id:"70000000-0000-4000-8000-000000000001",
            game_key:gameKey,
            challenge,
            expires_at:new Date(Date.now()+7*24*60*60*1000).toISOString(),
          }];
        } else if (rpcName === "guess_studyspace_game_letter") {
          rpcData = [{masked_word:"p l a n e t",incorrect_guesses:0,remaining_attempts:6,is_solved:false,is_failed:false}];
        } else if (rpcName === "submit_studyspace_game") {
          rpcData = [{session_id:"70000000-0000-4000-8000-000000000001",score:100,max_score:100,xp_awarded:10,total_xp:250,level:2}];
        }
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(rpcData) });
        return;
      }
      if (path.startsWith("/rest/v1/")) {
        await route.fulfill({
          status: method === "DELETE" ? 204 : 200,
          contentType: "application/json",
          body: method === "DELETE" ? "" : "[]",
        });
        return;
      }
      if (path.startsWith("/functions/v1/")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: [], messages: [], notifications: [] }),
        });
        return;
      }
      if (path.startsWith("/storage/v1/")) {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({}) });
        return;
      }
      await route.continue();
    });

    const page = await context.newPage();
    const deviceCdp = await context.newCDPSession(page);
    await deviceCdp.send("WebAuthn.enable");
    await deviceCdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: false,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    const pageErrors = [];
    const reactSuspenseErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      const text = message.text();
      if (message.type() === "error"
        && (text.includes("Minified React error #426")
          || text.includes("A component suspended while responding to synchronous input"))) {
        reactSuspenseErrors.push(text);
      }
    });

    await page.goto(previewUrl, { waitUntil: "domcontentloaded" });
    await page.locator(".app-shell").waitFor({ state: "visible", timeout: 45_000 });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 20_000 });
    assert.equal(await page.locator(".page-content").getAttribute("data-page"), "Overview", "The authenticated learner should land on Overview.");
    const promotionNotice = page.locator(".access-promotion-dialog");
    await promotionNotice.waitFor({ state: "visible", timeout: 10_000 });
    assert.match(await promotionNotice.innerText(), /31 January 2027/);
    await promotionNotice.getByRole("button", { name: "Continue learning", exact: true }).click();
    await promotionNotice.waitFor({ state: "detached", timeout: 5_000 });

    // Consent choices fade away after saving and can be reviewed later from Settings.
    const consentBanner = page.locator(".cookie-consent");
    await consentBanner.waitFor({ state: "visible", timeout: 10_000 });
    await consentBanner.getByRole("button", { name: "Manage preferences", exact: true }).click();
    const consentOptions = page.locator(".cookie-preference-panel input[type=checkbox]");
    await consentOptions.nth(1).check();
    await consentBanner.getByRole("button", { name: "Save choices", exact: true }).click();
    await consentBanner.waitFor({ state: "detached", timeout: 5_000 });
    assert.equal(await page.locator(".cookie-settings-reopen").count(), 0, "Saving privacy choices must not leave a floating privacy button.");
    const savedConsent = await page.evaluate(() => JSON.parse(localStorage.getItem("studyspace-student-storage-preferences-v1") || "null"));
    assert.equal(savedConsent?.necessary, true, "Essential storage must remain enabled.");
    assert.equal(savedConsent?.analytics, true, "The selected analytics preference must persist.");
    assert.equal(savedConsent?.marketing, false, "Unselected marketing preference must remain disabled.");

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator(".app-shell").waitFor({ state: "visible", timeout: 45_000 });
    assert.equal(await page.locator(".cookie-consent").count(), 0, "A saved privacy choice must not reappear on reload.");
    const sidebar = page.locator("#student-navigation-drawer");
    await sidebar.getByRole("button", { name: "Settings", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Settings");
    await page.getByRole("button", { name: "Review privacy choices" }).click();
    await page.locator(".cookie-preference-panel").waitFor({ state: "visible" });
    const restoredConsent = page.locator(".cookie-preference-panel input[type=checkbox]");
    assert.equal(await restoredConsent.nth(1).isChecked(), true, "Analytics preference must be restored after reload.");
    assert.equal(await restoredConsent.nth(2).isChecked(), false, "Marketing preference must remain rejected after reload.");
    await page.locator(".cookie-consent").getByRole("button", { name: "Save choices", exact: true }).click();
    await page.locator(".cookie-consent").waitFor({ state: "detached" });
    await sidebar.getByRole("button", { name: "Overview", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Overview");

    // Exercise the real Student Library upload, IndexedDB save, preview and PDF.js render path.
    await sidebar.getByRole("button", { name: "Study Materials & Resources", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Study Materials & Resources");
    const samplePdf = await PDFDocument.create();
    const samplePage = samplePdf.addPage([595, 842]);
    samplePage.drawText("Study Space PDF page one render test", { x: 48, y: 780, size: 18 });
    // Page 2 is graphics-only, like a scanned worksheet or image-heavy handout.
    const samplePageTwo = samplePdf.addPage([595, 842]);
    samplePageTwo.drawRectangle({ x: 48, y: 500, width: 460, height: 250, color: rgb(0.18, 0.32, 0.58), borderColor: rgb(0.05, 0.12, 0.25), borderWidth: 8 });
    samplePageTwo.drawLine({ start: { x: 54, y: 450 }, end: { x: 500, y: 350 }, color: rgb(0.95, 0.38, 0.2), thickness: 12 });
    samplePageTwo.drawRectangle({ x: 90, y: 120, width: 360, height: 120, color: rgb(0.2, 0.62, 0.48) });
    const scannedPixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC", "base64");
    const scannedImage = await samplePdf.embedPng(scannedPixel);
    samplePageTwo.drawImage(scannedImage, { x: 170, y: 260, width: 260, height: 170 });

    const samplePageThree = samplePdf.addPage([595, 842]);
    samplePageThree.drawText("Study Space PDF page three render test", { x: 48, y: 780, size: 18 });
    samplePageThree.drawRectangle({ x: 48, y: 500, width: 460, height: 180, borderColor: rgb(0.38, 0.26, 0.78), borderWidth: 3 });

    // Page 4 uses landscape geometry to exercise rotation and fit-width calculations.
    const samplePageFour = samplePdf.addPage([842, 595]);
    samplePageFour.drawText("Study Space landscape PDF page four render test", { x: 48, y: 540, size: 18 });
    samplePageFour.drawRectangle({ x: 48, y: 80, width: 730, height: 360, color: rgb(0.9, 0.88, 0.78) });
    const samplePdfBytes = Buffer.from(await samplePdf.save());
    await page.locator('input[type="file"]').setInputFiles({
      name: "qa-material.pdf",
      // Reproduce storage responses that preserve a valid PDF payload but report
      // a generic binary MIME type. The browser fallback must still recognise PDF.
      mimeType: "application/octet-stream",
      buffer: samplePdfBytes,
    });
    await page.getByRole("button", { name: "Save 1 material(s)", exact: true }).click();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.getByRole("button", { name: "Preview qa-material.pdf", exact: true }).click();
    await page.locator(".pdf-viewer").waitFor({ state: "visible", timeout: 15_000 });
    const readerLayout = await page.evaluate(() => {
      const modalHeader = document.querySelector(".library-viewer-header");
      const actionGroup = document.querySelector(".library-viewer-header-actions");
      const toolsHeader = document.querySelector(".viewer-tools-own > .viewer-tools-header");
      const reader = document.querySelector(".pdf-viewer");
      const stage = document.querySelector(".pdf-viewer-stage");
      const rect = (element) => {
        const box = element?.getBoundingClientRect();
        return box ? { width: box.width, height: box.height } : null;
      };
      return {
        modalHeader: rect(modalHeader),
        actionDirection: actionGroup ? getComputedStyle(actionGroup).flexDirection : "missing",
        actionWrap: actionGroup ? getComputedStyle(actionGroup).flexWrap : "missing",
        duplicateReaderHeader: toolsHeader ? getComputedStyle(toolsHeader).display : "missing",
        reader: rect(reader),
        stage: rect(stage),
      };
    });
    assert.equal(readerLayout.actionDirection, "row", "Preview actions should be inline, not stacked vertically.");
    assert.equal(readerLayout.actionWrap, "nowrap", "Preview actions should remain in one compact toolbar.");
    assert.equal(readerLayout.duplicateReaderHeader, "none", "The Reading Room should not repeat the file title in a second header.");
    assert.ok(readerLayout.stage?.height && readerLayout.stage.height >= 240, "The PDF canvas should receive a substantial reading area: " + JSON.stringify(readerLayout));
    const viewerGeometry = await page.locator(".library-viewer-backdrop").evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
    });
    assert.ok(Math.abs(viewerGeometry.top) <= 1 && Math.abs(viewerGeometry.left) <= 1, "File preview must be fixed to the viewport even when the library page was scrolled.");
    assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden", "Opening a file preview must lock background scrolling.");
    await page.waitForFunction(() => document.querySelector(".pdf-reader-page-controls span")?.textContent?.trim() === "/ 4", undefined, { timeout: 20_000 });
    const assertPdfPageRendered = async (pageNumber) => {
      await page.locator(".pdf-render-status").waitFor({ state: "detached", timeout: 25_000 });
      try {
        await page.waitForFunction((number) => {
          const canvas = document.querySelector(".pdf-viewer canvas[aria-label='PDF page " + number + "']");
          if (!canvas || canvas.width < 250 || canvas.height < 300) return false;
          const context = canvas.getContext("2d");
          if (!context) return false;
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          let nonWhitePixels = 0;
          // The fixture is intentionally sparse (a single line of text on each
          // page). Scan every pixel so this check cannot step over its glyphs.
          for (let index = 0; index < pixels.length; index += 4) {
            if (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245) {
              nonWhitePixels++;
              if (nonWhitePixels > 10) return true;
            }
          }
          return false;
        }, pageNumber, { timeout: 25_000 });
      } catch (reason) {
        const diagnostics = await page.evaluate((number) => {
          const canvas = document.querySelector(".pdf-viewer canvas[aria-label='PDF page " + number + "']");
          let nonWhitePixels = 0;
          if (canvas instanceof HTMLCanvasElement && canvas.width && canvas.height) {
            const context = canvas.getContext("2d");
            if (context) {
              const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
              for (let index = 0; index < pixels.length; index += 4) {
                if (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245) nonWhitePixels++;
              }
            }
          }
          return {
            expectedPage: number,
            currentPageInput: document.querySelector(".pdf-reader-page-controls input")?.value ?? null,
            canvasPresent: Boolean(canvas),
            canvasWidth: canvas?.width ?? null,
            canvasHeight: canvas?.height ?? null,
            nonWhitePixels,
            renderStatus: document.querySelector(".pdf-render-status")?.textContent ?? null,
            readerError: document.querySelector(".pdf-viewer-error")?.textContent ?? null,
            stageText: document.querySelector(".pdf-viewer-stage")?.textContent?.slice(0, 400) ?? null,
            nativeViewer: Boolean(document.querySelector(".pdf-native-fallback")),
            readerNotice: document.querySelector(".pdf-reader-notice")?.textContent ?? null,
          };
        }, pageNumber);
        await mkdir("artifacts/mia-responsive", { recursive: true });
        await page.screenshot({ path: "artifacts/mia-responsive/pdf-page-" + pageNumber + "-failure.png", fullPage: false }).catch(() => undefined);
        throw new Error("PDF page render acceptance failed: " + JSON.stringify(diagnostics) + "; original: " + String(reason));
      }
    };
    await assertPdfPageRendered(1);
    const annotationAppearance = await page.locator(".pdf-annotation-layer").evaluate((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, shadow: style.boxShadow };
    });
    assert.equal(annotationAppearance.background, "rgba(0, 0, 0, 0)", "The PDF annotation layer must remain transparent so it cannot cover page artwork.");
    assert.equal(annotationAppearance.shadow, "none", "The transparent annotation layer must not add an opaque page-sized shadow.");
    await page.getByRole("button", { name: "Bookmark this page", exact: true }).click();
    await page.getByRole("button", { name: "Remove page bookmark", exact: true }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Go to bookmarked page 1", exact: true }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Fit page", exact: true }).click();
    await page.waitForFunction(() => {
      const stage = document.querySelector(".pdf-viewer-stage");
      const canvas = document.querySelector(".pdf-viewer canvas[aria-label='PDF page 1']");
      return Boolean(stage && canvas && canvas.clientHeight <= stage.clientHeight + 2);
    }, undefined, { timeout: 10_000 });
    await page.getByRole("button", { name: "Next page", exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.pdf-reader-page-controls input')?.value === "2", undefined, { timeout: 10_000 });
    await assertPdfPageRendered(2);
    await page.getByRole("button", { name: "Next page", exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.pdf-reader-page-controls input')?.value === "3", undefined, { timeout: 10_000 });
    await assertPdfPageRendered(3);
    await page.getByRole("button", { name: "Next page", exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.pdf-reader-page-controls input')?.value === "4", undefined, { timeout: 10_000 });
    await assertPdfPageRendered(4);
    await page.setViewportSize({ width: 662, height: 708 });
    const compactReader = await page.evaluate(() => {
      const row = document.querySelector(".pdf-reader-toolbar-row");
      const tools = document.querySelector(".pdf-reader-tools");
      const stage = document.querySelector(".pdf-viewer-stage");
      const metrics = (element) => element ? {
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        overflowX: getComputedStyle(element).overflowX,
      } : null;
      return { row: metrics(row), tools: metrics(tools), stage: metrics(stage) };
    });
    assert.ok(compactReader.stage?.clientWidth > 400, "The 662px reader must leave useful horizontal space for the page: " + JSON.stringify(compactReader));
    assert.ok(compactReader.row && compactReader.row.scrollWidth <= compactReader.row.clientWidth + 1,
      "The compact reader's navigation/zoom row must wrap instead of scrolling horizontally: " + JSON.stringify(compactReader));
    assert.ok(compactReader.tools && compactReader.tools.scrollWidth <= compactReader.tools.clientWidth + 1,
      "The compact reader's annotation/search toolbar must wrap instead of scrolling horizontally: " + JSON.stringify(compactReader));
    assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden", "The preview must keep the library page from scrolling behind it.");
    // Verify that the reader fits a narrow phone viewport, then exercise its native-browser fallback.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => {
      const stage = document.querySelector(".pdf-viewer-stage");
      const canvas = document.querySelector(".pdf-viewer canvas[aria-label='PDF page 4']");
      return Boolean(stage && canvas && stage.clientWidth > 160 && canvas.clientWidth <= stage.clientWidth + 2);
    }, undefined, { timeout: 20_000 });
    await page.getByRole("button", { name: "Use browser PDF view", exact: true }).click();
    await page.locator(".pdf-native-fallback").waitFor({ state: "visible", timeout: 10_000 });
    const nativeFallbackUrl = await page.locator(".pdf-native-fallback").getAttribute("src");
    assert.ok(nativeFallbackUrl?.startsWith("blob:"), "The alternate PDF view must use the original local file bytes.");
    const nativeFallbackMime = await page.evaluate(async (url) => {
      const response = await fetch(url);
      return response.headers.get("content-type") || "";
    }, nativeFallbackUrl);
    assert.match(nativeFallbackMime, /application\/pdf/i,
      "The browser fallback must expose a PDF MIME type even when the uploaded file was labelled application/octet-stream.");
    await page.getByRole("button", { name: "Return to Study Space reader", exact: true }).click();
    await page.locator(".pdf-viewer canvas[aria-label='PDF page 4']").waitFor({ state: "visible" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Close preview", exact: true }).click();
    assert.equal(await page.evaluate(() => document.body.style.overflow), "", "Closing the preview must restore background scrolling.");

    // Build tiny OOXML files to exercise the real Word and spreadsheet viewers.
    const docxBytes = Buffer.from(zipSync({
      "[Content_Types].xml": strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
      "_rels/.rels": strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
      "word/document.xml": strToU8('<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Study Space Word preview smoke test</w:t></w:r></w:p><w:sectPr/></w:body></w:document>'),
    }));
    await page.locator('input[type="file"]').setInputFiles({ name: "qa-word.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: docxBytes });
    await page.getByRole("button", { name: "Save 1 material(s)", exact: true }).click();
    await page.getByRole("button", { name: "Preview qa-word.docx", exact: true }).click();
    await page.getByRole("region", { name: "Word document viewer" }).waitFor({ state: "visible", timeout: 15_000 });
    await page.getByText("Study Space Word preview smoke test", { exact: false }).waitFor({ state: "visible", timeout: 20_000 });
    await page.getByRole("button", { name: "Close preview", exact: true }).click();

    const xlsxBytes = Buffer.from(zipSync({
      "[Content_Types].xml": strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
      "xl/workbook.xml": strToU8('<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="QA Sheet" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      "xl/_rels/workbook.xml.rels": strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
      "xl/worksheets/sheet1.xml": strToU8('<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Study Space spreadsheet preview smoke test</t></is></c></row></sheetData></worksheet>'),
    }));
    await page.locator('input[type="file"]').setInputFiles({ name: "qa-sheet.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: xlsxBytes });
    await page.getByRole("button", { name: "Save 1 material(s)", exact: true }).click();
    await page.getByRole("button", { name: "Preview qa-sheet.xlsx", exact: true }).click();
    await page.getByRole("region", { name: "Spreadsheet viewer" }).waitFor({ state: "visible", timeout: 15_000 });
    await page.getByText("Study Space spreadsheet preview smoke test", { exact: true }).waitFor({ state: "visible", timeout: 15_000 });
    await page.getByRole("button", { name: "Close preview", exact: true }).click();

    await sidebar.getByRole("button", { name: "Overview", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Overview");

    const readShellGeometry = () => page.evaluate(() => {
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error("Missing shell element: " + selector);
        const box = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          left: box.left,
          right: box.right,
          top: box.top,
          width: box.width,
          height: box.height,
          borderTopLeftRadius: style.borderTopLeftRadius,
          borderTopRightRadius: style.borderTopRightRadius,
        };
      };
      return {
        viewport: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        sidebar: rect("#student-navigation-drawer"),
        main: rect(".main-area"),
        utilityFooter: rect(".sidebar-bottom"),
        content: rect(".page-content"),
      };
    });
    const assertHoverTransition = async (control, label) => {
      await page.mouse.move(0, 0);
      const before = await control.evaluate(element => ({
        transform: getComputedStyle(element).transform,
        borderColor: getComputedStyle(element).borderColor,
      }));
      await control.hover();
      await page.waitForTimeout(260);
      const after = await control.evaluate(element => ({
        transform: getComputedStyle(element).transform,
        borderColor: getComputedStyle(element).borderColor,
      }));
      assert.notEqual(after.transform, before.transform, label + " should visibly lift or move on hover.");
      assert.notEqual(after.borderColor, before.borderColor, label + " should visibly highlight its edge on hover.");
      await page.mouse.move(0, 0);
    };
    const expandedShell = await readShellGeometry();
    const expandedBrandOrder = await sidebar.evaluate(element => {
      const brand = element.querySelector(".brand");
      const home = brand?.querySelector(".brand-home-link")?.getBoundingClientRect();
      const toggle = brand?.querySelector(".desktop-sidebar-toggle")?.getBoundingClientRect();
      return { homeRight: home?.right ?? null, toggleLeft: toggle?.left ?? null };
    });
    assert.ok(
      expandedBrandOrder.homeRight !== null && expandedBrandOrder.toggleLeft !== null &&
      expandedBrandOrder.toggleLeft >= expandedBrandOrder.homeRight - 1,
      "The desktop collapse control must sit to the right of the Study Space logo on every Student tab."
    );
    await assertHoverTransition(sidebar.getByRole("button", { name: "Collapse left navigation" }), "Student sidebar collapse control");
    assert.ok(expandedShell.main.left >= expandedShell.sidebar.right - 1, "Expanded workspace must start after the sidebar.");
    assert.ok(expandedShell.main.left - expandedShell.sidebar.right < 28, "Expanded sidebar gutter should remain compact.");
    assert.equal(await page.locator(".topbar").count(), 0, "The desktop workspace must not render a redundant top toolbar.");
    assert.ok(expandedShell.content.top < 100, "Page content should begin near the top of the workspace without a reserved toolbar row.");
    assert.ok(Number.parseFloat(expandedShell.utilityFooter.borderTopLeftRadius) >= 16 && Number.parseFloat(expandedShell.utilityFooter.borderTopRightRadius) >= 16, "The sidebar install/sync area must have a rounded outer card.");
    const footerUtility = await page.locator(".sidebar-bottom").evaluate(element => ({
      buttonRadius: getComputedStyle(element.querySelector(".install-app-link")).borderTopLeftRadius,
      offlineVisible: getComputedStyle(element.querySelector(".offline-status")).display !== "none",
    }));
    assert.ok(Number.parseFloat(footerUtility.buttonRadius) >= 12, "The install action must use rounded button corners.");
    assert.ok(expandedShell.content.left >= expandedShell.main.left - 1, "Content must not retain a stale sidebar offset.");
    assert.ok(expandedShell.content.right <= expandedShell.main.right + 1, "Content must fit the workspace width.");
    assert.ok(expandedShell.documentWidth <= expandedShell.viewport + 1, "Expanded desktop shell must not overflow horizontally.");

    await page.getByRole("button", { name: "Collapse left navigation" }).click();
    await page.waitForFunction(() => document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));
    await delay(350);
    assert.equal(await page.evaluate(() => localStorage.getItem("studyspace-sidebar-collapsed")), "true", "Sidebar collapse preference should persist.");
    const collapsedShell = await readShellGeometry();
    const collapsedBrandOrder = await sidebar.evaluate(element => {
      const brand = element.querySelector(".brand");
      const home = brand?.querySelector(".brand-home-link")?.getBoundingClientRect();
      const toggle = brand?.querySelector(".desktop-sidebar-toggle")?.getBoundingClientRect();
      return {
        homeBottom: home?.bottom ?? null,
        homeCenterX: home ? home.left + home.width / 2 : null,
        toggleTop: toggle?.top ?? null,
        toggleCenterX: toggle ? toggle.left + toggle.width / 2 : null,
      };
    });
    assert.ok(
      collapsedBrandOrder.homeBottom !== null && collapsedBrandOrder.toggleTop !== null &&
      collapsedBrandOrder.toggleTop >= collapsedBrandOrder.homeBottom - 1 &&
      Math.abs(collapsedBrandOrder.homeCenterX - collapsedBrandOrder.toggleCenterX) < 1,
      "The compact desktop collapse control must sit below and centred under the Study Space logo."
    );
    assert.ok(collapsedShell.sidebar.width <= 82, "Collapsed sidebar should become a compact icon rail.");
    assert.equal(await page.getByRole("button", { name: "Expand left navigation" }).getAttribute("aria-expanded"), "false", "The compact rail control must expose its collapsed state.");
    const collapsedIcons = await sidebar.locator(".sidebar-nav-slot .nav-item").evaluateAll(elements => elements.map(element => {
      const button = element.getBoundingClientRect();
      const icon = element.querySelector("svg")?.getBoundingClientRect();
      return { width: button.width, height: button.height, iconCentered: Boolean(icon && Math.abs((button.left + button.width / 2) - (icon.left + icon.width / 2)) < 1 && Math.abs((button.top + button.height / 2) - (icon.top + icon.height / 2)) < 1) };
    }));
    assert.ok(collapsedIcons.length > 0 && collapsedIcons.every(item => item.width >= 44 && item.height >= 44 && item.iconCentered), "Collapsed navigation icons must have consistent 44px+ hit areas and centered glyphs.");
    await assertHoverTransition(sidebar.locator(".sidebar-nav-slot .nav-item").first(), "Collapsed navigation icon");
    assert.ok(collapsedShell.main.left < expandedShell.main.left - 120, "Workspace must reflow left when the sidebar collapses.");
    assert.ok(collapsedShell.main.width > expandedShell.main.width + 100, "Workspace must gain the released sidebar width.");
    assert.ok(collapsedShell.content.left >= collapsedShell.main.left - 1, "Collapsed content must not retain expanded-layout spacing.");
    assert.ok(collapsedShell.content.right <= collapsedShell.main.right + 1, "Collapsed content must fit the workspace width.");
    assert.ok(collapsedShell.documentWidth <= collapsedShell.viewport + 1, "Collapsed desktop shell must not overflow horizontally.");
    await page.getByRole("button", { name: "Expand left navigation" }).click();
    assert.equal(await page.getByRole("button", { name: "Collapse left navigation" }).getAttribute("aria-expanded"), "true", "The expanded control must expose its expanded state.");
    await page.waitForFunction(() => !document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));

    // Verify the mobile drawer overlays the workspace and returns fully off-canvas.
    await page.setViewportSize({ width: 390, height: 844 });
    const mainWidthBeforeDrawer = await page.locator(".main-area").evaluate((element) => element.getBoundingClientRect().width);
    assert.equal(await page.locator(".topbar").count(), 0, "Student should not render a persistent top toolbar on mobile.");
    const mobileQuickNav = page.locator(".mobile-bottom-nav");
    assert.equal(await mobileQuickNav.isVisible(), true, "Mobile quick navigation should remain visible without the toolbar.");
    assert.equal(await mobileQuickNav.getByRole("button", { name: "More", exact: true }).count(), 1, "The More control should be the drawer entry point.");
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.waitForFunction(() => document.querySelector("#student-navigation-drawer")?.classList.contains("sidebar-open"));
    await delay(400);
    const openedDrawer = await sidebar.boundingBox();
    const drawerMetrics = await sidebar.evaluate(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        viewportWidth: window.innerWidth,
        rectWidth: rect.width,
        cssWidth: style.width,
        cssMaxWidth: style.maxWidth,
        boxSizing: style.boxSizing,
        paddingLeft: style.paddingLeft,
        paddingRight: style.paddingRight,
        minWidth: style.minWidth,
      };
    });
    const drawerViewportWidth = await page.evaluate(() => window.innerWidth);
    console.log("Student mobile drawer metrics:", JSON.stringify(drawerMetrics));
    assert.ok(openedDrawer && Math.abs(openedDrawer.x) < 1, "Mobile drawer should open flush with the left edge.");
    assert.ok(openedDrawer && openedDrawer.width <= 270 && openedDrawer.width < drawerViewportWidth * 0.85, "Mobile drawer should leave a visible portion of the learning page uncovered: " + JSON.stringify(drawerMetrics));
    assert.ok(await sidebar.locator(".profile-card-main").isVisible(), "The student profile card should be one clear clickable row with the learner picture and details.");
    assert.equal(await sidebar.locator(".profile-open-icon,.profile-card-open,.student-sidebar-notifications").count(), 0, "The drawer should not duplicate the profile icon or host notifications.");
    assert.ok(await sidebar.getByRole("navigation", { name: "Main navigation" }).isVisible(), "Mobile drawer must show its real navigation rather than a blank overlay.");
    assert.ok(await sidebar.getByRole("button", { name: "Overview", exact: true }).isVisible(), "Mobile drawer should expose working destinations.");
    assert.equal(await page.locator(".mobile-scrim").isVisible(), true, "Mobile drawer must show its dismissible backdrop.");
    assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden", "Opening the drawer must lock background scrolling.");
    await page.getByRole("button", { name: "Close navigation", exact: true }).click();
    await page.waitForFunction(() => {
      const drawer = document.querySelector("#student-navigation-drawer");
      return Boolean(drawer && !drawer.classList.contains("sidebar-open"));
    }, undefined, { timeout: 10_000 });
    await page.waitForFunction(() => {
      const drawer = document.querySelector("#student-navigation-drawer");
      return Boolean(drawer && drawer.getBoundingClientRect().right < 0);
    }, undefined, { timeout: 10_000 });
    const mainWidthAfterDrawer = await page.locator(".main-area").evaluate((element) => element.getBoundingClientRect().width);
    assert.ok(Math.abs(mainWidthAfterDrawer - mainWidthBeforeDrawer) < 1, "Closing the mobile drawer must not resize or zoom the page.");
    assert.equal(await page.evaluate(() => document.body.style.overflow), "", "Closing the drawer must restore background scrolling.");

    // Escape closes the modal drawer and returns keyboard focus to its More trigger.
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.waitForFunction(() => document.querySelector("#student-navigation-drawer")?.classList.contains("sidebar-open"));
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("#student-navigation-drawer")?.classList.contains("sidebar-open"));
    assert.equal(
      await page.getByRole("button", { name: "More", exact: true }).evaluate((element) => element === document.activeElement),
      true,
      "Closing the mobile drawer with Escape should restore focus to the More trigger.",
    );
    await page.setViewportSize({ width: 1280, height: 900 });

    const readSidebarFooterMetrics = () => sidebar.evaluate((element) => {
      const round = (value) => Math.round(value * 10) / 10;
      const metrics = (selector) => {
        const node = element.querySelector(selector);
        if (!node) return null;
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return {
          display: style.display,
          width: round(rect.width),
          height: round(rect.height),
          borderRadius: style.borderRadius,
          padding: style.padding,
          backgroundImage: style.backgroundImage,
          gap: style.gap,
          rowGap: style.rowGap,
          marginTop: style.marginTop,
          marginBottom: style.marginBottom,
          minHeight: style.minHeight,
          lineHeight: style.lineHeight,
        };
      };
      return {
        footer: metrics(".sidebar-bottom"),
        install: metrics(".sidebar-bottom > .install-app-link"),
        profile: metrics(".sidebar-bottom > .profile-card-with-id"),
        profileAction: metrics(".sidebar-bottom > .profile-card-with-id > .profile-card-main"),
        avatar: metrics(".sidebar-bottom > .profile-card-with-id > .profile-card-main .avatar"),
      };
    });

    const assertSidebarMetricParity = (actual, expected, label) => {
      assert.ok(actual && expected, label + " must exist in both Student layouts.");
      const { width: actualWidth, ...actualAppearance } = actual;
      const { width: expectedWidth, ...expectedAppearance } = expected;
      assert.deepEqual(actualAppearance, expectedAppearance, label + " must use the same size, radius, padding and surface treatment.");
      assert.ok(
        Math.abs(actualWidth - expectedWidth) <= 3,
        label + ` width must match within the 3px outer-shell tolerance (MIΛ ${actualWidth}px, Student ${expectedWidth}px).`,
      );
    };

    const destinations = [
      "Today's Session",
      "Learning Studio",
      "Languages",
      "MIΛ",
      "Subjects",
      "Labs",
      "Study & Exams",
      "Study Materials & Resources",
      "Reading Library",
      "Planner",
      "Timetable",
      "Academic Calendar",
      "Progress",
      "My Level & Badges",
      "Rewards & referrals",
      "Games",
      "Messages",
      "Friends",
      "Testimonials",
      "Help & feedback",
      "Subscription",
    ];

    let previousDesktopDestination = "Overview";
    for (const destination of destinations) {
      const destinationButton = sidebar.getByRole("button", { name: destination, exact: true });
      let miaChunkWasDelayed = false;
      let normalFooterExpanded = null;
      let normalFooterCollapsed = null;
      if (destination === "MIΛ") {
        normalFooterExpanded = await readSidebarFooterMetrics();

        // Capture the ordinary Student compact footer before MIΛ so we can
        // compare Install/Profile card geometry, not merely whether it exists.
        await sidebar.getByRole("button", { name: "Collapse left navigation" }).click();
        await page.waitForFunction(() => document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));
        normalFooterCollapsed = await readSidebarFooterMetrics();
        await sidebar.getByRole("button", { name: "Expand left navigation" }).click();
        await page.waitForFunction(() => !document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));

        // Simulate a fast click with no preceding hover/focus. Delay the lazy
        // chunk deliberately: the previous page must remain visible until
        // MIΛ's component and extracted styles are ready.
        const miaChunkRequest = page.waitForRequest(
          request => /(?:MiaChat|miachat)-[A-Za-z0-9_-]+[.]js(?:[?].*)?$/i.test(new URL(request.url()).pathname),
          { timeout: 15_000 },
        );
        const delayMiaChunk = async route => {
          await new Promise(resolve => setTimeout(resolve, 650));
          await route.continue();
        };
        await page.route(/(?:MiaChat|miachat)-[A-Za-z0-9_-]+[.]js/, delayMiaChunk);
        miaChunkWasDelayed = true;
        await destinationButton.evaluate(element => (element).click());
        await miaChunkRequest;
        await page.waitForTimeout(120);
        const pendingHandoff = await page.evaluate(() => ({
          page: document.querySelector(".page-content")?.getAttribute("data-page") ?? null,
          fallbackVisible: Boolean(document.querySelector('[data-route-chunk-loading="true"]')),
          hasMiaShell: document.querySelector(".app-shell")?.classList.contains("app-shell-mia") ?? false,
        }));
        assert.equal(
          pendingHandoff.page,
          previousDesktopDestination,
          "A cold MIΛ click must keep the previous Student screen mounted while its chunk loads.",
        );
        assert.equal(pendingHandoff.fallbackVisible, false, "A cold MIΛ click must not flash the generic Suspense screen.");
        assert.equal(pendingHandoff.hasMiaShell, false, "The Student shell must not switch layout before MIΛ is ready.");
      } else {
        await destinationButton.click();
      }
      await page.waitForFunction(
        (expected) => document.querySelector(".page-content")?.getAttribute("data-page") === expected,
        destination,
      );
      if (miaChunkWasDelayed) {
        await page.unroute(/(?:MiaChat|miachat)-[A-Za-z0-9_-]+[.]js/);
      }
      await page.waitForFunction(() => !document.querySelector('[data-route-chunk-loading="true"]'));
      assert.equal(
        await page.locator(".page-content").getAttribute("data-page"),
        destination,
        `Navigation should open the ${destination} screen.`,
      );
      assert.equal(await page.locator(".topbar").count(), 0, `${destination} must not render a redundant global toolbar.`);
      if (destination === "MIΛ") {
        const miaHandoff = await page.evaluate(() => {
          const shell = document.querySelector(".app-shell");
          const main = document.querySelector(".main-area-mia");
          const content = document.querySelector(".page-content");
          return {
            appShellClass: shell?.className ?? "",
            hasWholePageReveal: content?.classList.contains("ss-motion-reveal") ?? false,
            pageAnimation: content ? getComputedStyle(content).animationName : "missing",
            shellTransition: shell ? getComputedStyle(shell).transitionProperty : "missing",
            mainTransition: main ? getComputedStyle(main).transitionProperty : "missing",
            chunkFallbackVisible: Boolean(document.querySelector('[data-route-chunk-loading="true"]')),
          };
        });
        assert.match(miaHandoff.appShellClass, /app-shell-mia/);
        assert.equal(miaHandoff.hasWholePageReveal, false, "MIΛ must not replay the generic whole-page reveal.");
        assert.equal(miaHandoff.pageAnimation, "none", "MIΛ's page wrapper must not run a clipping/opacity entrance animation.");
        assert.equal(miaHandoff.shellTransition, "none", "The root Student shell must not animate between layout modes.");
        assert.equal(miaHandoff.mainTransition, "none", "The MIΛ main workspace must not slide across the viewport.");
        assert.equal(miaHandoff.chunkFallbackVisible, false, "The MIΛ module must open without the generic route-loading panel.");

        const miaFooterExpanded = await readSidebarFooterMetrics();
        for (const key of ["install", "profile", "profileAction", "avatar", "footer"]) {
          assertSidebarMetricParity(
            miaFooterExpanded[key],
            normalFooterExpanded[key],
            `MIΛ expanded sidebar ${key}`,
          );
        }

        await sidebar.getByRole("button", { name: "Collapse left navigation" }).click();
        await page.waitForFunction(() => document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));
        const miaFooterCollapsed = await readSidebarFooterMetrics();
        console.log("Student compact footer metrics:", JSON.stringify({
          normal: normalFooterCollapsed,
          mia: miaFooterCollapsed,
        }));
        for (const key of ["footer", "install", "profile", "profileAction", "avatar"]) {
          assertSidebarMetricParity(
            miaFooterCollapsed[key],
            normalFooterCollapsed[key],
            `MIΛ compact sidebar ${key}`,
          );
        }
        assert.notEqual(miaFooterCollapsed.profile?.display, "none", "MIΛ compact rail must keep the same profile shortcut visible as other Student tabs.");
        assert.equal(miaFooterCollapsed.install?.width, 44, "MIΛ compact Install action must use the shared 44px icon tile.");
        await sidebar.getByRole("button", { name: "Expand left navigation" }).click();
        await page.waitForFunction(() => !document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));
      }
      if (previousDesktopDestination === "MIΛ" && destination !== "MIΛ") {
        const returnHandoff = await page.evaluate(() => ({
          stillMia: document.querySelector(".app-shell")?.classList.contains("app-shell-mia") ?? false,
          mainHasMiaClass: document.querySelector(".main-area")?.classList.contains("main-area-mia") ?? false,
          hasWholePageReveal: document.querySelector(".page-content")?.classList.contains("ss-motion-reveal") ?? false,
        }));
        assert.equal(returnHandoff.stillMia, false, "Leaving MIΛ must return to the shared Student shell.");
        assert.equal(returnHandoff.mainHasMiaClass, false, "Leaving MIΛ must restore the normal workspace without an intermediate layout animation.");
        assert.equal(returnHandoff.hasWholePageReveal, false, "The first Student screen after MIΛ must not clip-reveal the entire application.");
      } else if (destination !== "MIΛ") {
        assert.match(await page.locator(".page-content").getAttribute("class") || "", /ss-motion-reveal/, "Normal Student-to-Student navigation should keep its existing page reveal.");
      }
      if (destination === "Languages") {
        await page.getByRole("heading", { name: "Language learning, guided by the syllabus" }).waitFor({ state: "visible" });
      }
      if (destination === "My Level & Badges") {
        await page.getByRole("heading", { name: "My level" }).waitFor({ state: "visible" });
        await page.getByRole("heading", { name: "First Steps" }).waitFor({ state: "visible" });
      }
      if (destination === "Games") {
        await page.waitForFunction(() => document.querySelectorAll(".gm-card").length === 14, null, { timeout: 15_000 });
        const gameCardCount = await page.locator(".gm-card").count();
        assert.equal(gameCardCount, 14, "Games should render all 14 catalogue entries.");

        // Enrol a test-only platform credential online, then require it to unlock
        // the app when the following local-first game checks run offline.
        await sidebar.getByRole("button", { name: "Settings", exact: true }).click();
        await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Settings");
        const prepareCoreSections = page.getByRole("button", { name: "Prepare core sections", exact: true });
        await prepareCoreSections.click();
        await page.waitForFunction(() => {
          const items = Array.from(document.querySelectorAll(".offline-readiness-item small"));
          return items.length >= 20 && items.every(item => item.textContent?.includes("Available"));
        }, null, { timeout: 90_000 });
        const deviceSetup = page.locator(".offline-device-setup");
        const availability = await page.evaluate(async () => ({
          secureContext: window.isSecureContext,
          webAuthn: Boolean(window.PublicKeyCredential && navigator.credentials),
          platformAvailable: typeof PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable === "function"
            ? await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
            : null,
        }));
        console.log("Student QA platform authenticator availability:", JSON.stringify(availability));
        const setupSwitch = deviceSetup.getByRole("switch", { name: "Require device screen lock for offline access" });
        const setupError = deviceSetup.locator(".offline-device-error");
        if (await setupSwitch.isDisabled()) {
          throw new Error("Student offline device unlock setup is disabled: " + JSON.stringify(availability));
        }
        assert.equal(await setupSwitch.getAttribute("aria-checked"), "false", "A fresh device must show the screen-lock switch as off.");
        await setupSwitch.click();
        await Promise.race([
          page.waitForFunction(() => document.querySelector(".offline-device-switch")?.getAttribute("aria-checked") === "true", null, { timeout: 12_000 }),
          setupError.waitFor({ state: "visible", timeout: 12_000 }),
        ]);
        if (await setupSwitch.getAttribute("aria-checked") !== "true") {
          throw new Error("Student offline device unlock registration failed: " + (await setupError.textContent()));
        }

        // Explicitly switch it off, verify the per-account device flag, and
        // prove that going offline no longer displays the device-verification gate.
        page.once("dialog", dialog => dialog.accept());
        await setupSwitch.click();
        await page.waitForFunction(() => document.querySelector(".offline-device-switch")?.getAttribute("aria-checked") === "false");
        const disabledPreference = await page.evaluate(() => {
          const keys = Object.keys(localStorage);
          const disabled = keys.find(key => key.startsWith("studyspace:student:offline-device-unlock-disabled:v1:"));
          const credentials = keys.filter(key => key.startsWith("studyspace:student:offline-device-unlock:v1:"));
          return {
            disabledFlag: disabled ? localStorage.getItem(disabled) : null,
            remainingCredentialCount: credentials.length,
          };
        });
        assert.equal(disabledPreference.disabledFlag, "true", "Switching off must persist the per-device opt-out.");
        assert.equal(disabledPreference.remainingCredentialCount, 0, "Switching off must remove the local public-key record.");

        await page.evaluate(() => {
          Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
          window.dispatchEvent(new Event("offline"));
        });
        await delay(250);
        assert.equal(await page.locator(".offline-device-lock").count(), 0, "An explicitly disabled device lock must not block offline access.");

        // Restore connectivity and switch it back on to ensure re-enrolment
        // still works after an opt-out.
        await page.evaluate(() => {
          Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
          window.dispatchEvent(new Event("online"));
        });
        await page.waitForFunction(() => {
          const control = document.querySelector(".offline-device-switch");
          return Boolean(control && !(control instanceof HTMLButtonElement && control.disabled));
        });
        await setupSwitch.click();
        await Promise.race([
          page.waitForFunction(() => document.querySelector(".offline-device-switch")?.getAttribute("aria-checked") === "true", null, { timeout: 12_000 }),
          setupError.waitFor({ state: "visible", timeout: 12_000 }),
        ]);
        if (await setupSwitch.getAttribute("aria-checked") !== "true") {
          throw new Error("Student offline device unlock could not be re-enabled: " + (await setupError.textContent()));
        }

        await sidebar.getByRole("button", { name: "Games", exact: true }).click();
        await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Games");
        await page.waitForFunction(() => document.querySelectorAll(".gm-card").length === 14, null, { timeout: 15_000 });

        await page.evaluate(() => {
          Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
          window.dispatchEvent(new Event("offline"));
        });
        await page.locator(".offline-device-lock").waitFor({ state: "visible" });
        await page.getByRole("button", { name: "Unlock with device screen lock" }).click();
        await page.locator(".offline-device-lock").waitFor({ state: "detached", timeout: 8_000 });
        await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Games");
        await page.waitForFunction(() => document.querySelectorAll(".gm-card").length === 14, null, { timeout: 15_000 });
        const restoredGameState = await page.evaluate(() => ({
          page: document.querySelector(".page-content")?.getAttribute("data-page"),
          cards: document.querySelectorAll(".gm-card").length,
          lockVisible: Boolean(document.querySelector(".offline-device-lock")),
          rescueButton: Array.from(document.querySelectorAll(".gm-card-open")).find(button => button.textContent?.includes("The Rescue"))?.getAttribute("aria-label") ?? null,
        }));
        console.log("Student offline game state after device unlock:", JSON.stringify(restoredGameState));
        assert.equal(restoredGameState.lockVisible, false, "The verified device unlock should return to the learner's offline workspace.");

        await page.getByRole("button", { name: /The Rescue\./ }).click();
        await page.getByRole("heading", { name: "The Rescue", exact: true }).waitFor({ state: "visible" });
        await page.getByText("Practice mode · no XP").waitFor({ state: "visible" });
        await page.getByText(/does not change official XP, levels, badges, streaks or leaderboards/).waitFor({ state: "visible" });
        await page.getByRole("button", { name: "Start practice" }).click();
        await page.locator(".gm-shell").getByRole("button", { name: "Games" }).click();
        await page.getByRole("heading", { name: "Educational games", exact: true }).waitFor({ state: "visible" });

        await page.getByRole("button", { name: /Target 24\./ }).click();
        await page.getByRole("heading", { name: "Target 24", exact: true }).waitFor({ state: "visible" });
        await page.getByText("Practice mode · no XP").waitFor({ state: "visible" });
        await page.locator(".gm-shell").getByRole("button", { name: "Games" }).click();
        await page.getByRole("heading", { name: "Educational games", exact: true }).waitFor({ state: "visible" });
        await page.evaluate(() => {
          Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
          window.dispatchEvent(new Event("online"));
        });
      }
      if (destination === "MIΛ") {
        assert.equal(await page.locator(".topbar").count(), 0, "MIΛ must not render the duplicate Student global toolbar.");
        assert.equal(await page.locator(".mia-header").isVisible(), true, "MIΛ must retain its own workspace header and actions.");
        assert.equal(await sidebar.isVisible(), true, "The desktop Student navigation should remain visible while MIΛ is open.");
        assert.equal(await page.locator(".page-footer").isVisible(), false, "MIΛ should use its dedicated workspace without an extra page footer.");
        assert.equal(await page.locator(".mia-history-drawer").isVisible(), true, "Saved conversations must remain visible without their own collapse menu.");
        assert.equal(await page.locator(".mia-navigation-menu").count(), 0, "MIΛ must not render a second navigation toggle.");
        await assertHoverTransition(sidebar.getByRole("button", { name: "Collapse left navigation" }), "MIΛ outer sidebar collapse control");
        const miaBrandOrder = await sidebar.evaluate(element => {
          const brand = element.querySelector(".brand");
          const home = brand?.querySelector(".brand-home-link")?.getBoundingClientRect();
          const toggle = brand?.querySelector(".desktop-sidebar-toggle")?.getBoundingClientRect();
          return { homeRight: home?.right ?? null, toggleLeft: toggle?.left ?? null };
        });
        assert.ok(
          miaBrandOrder.homeRight !== null && miaBrandOrder.toggleLeft !== null &&
          miaBrandOrder.toggleLeft >= miaBrandOrder.homeRight - 1,
          "The MIΛ outer sidebar collapse control must remain to the right of the Study Space logo."
        );
        const expandedMiaCanvasWidth = await page.locator(".mia-studio-shell").evaluate(element => element.getBoundingClientRect().width);
        await sidebar.getByRole("button", { name: "Collapse left navigation" }).click();
        await page.waitForFunction(() => document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));
        await page.waitForTimeout(450);
        assert.ok((await sidebar.boundingBox())?.width <= 82, "MIΛ must use the same compact system icon rail as every other Student page.");
        const collapsedMiaBrandOrder = await sidebar.evaluate(element => {
          const brand = element.querySelector(".brand");
          const home = brand?.querySelector(".brand-home-link")?.getBoundingClientRect();
          const toggle = brand?.querySelector(".desktop-sidebar-toggle")?.getBoundingClientRect();
          return {
            homeBottom: home?.bottom ?? null,
            homeCenterX: home ? home.left + home.width / 2 : null,
            toggleTop: toggle?.top ?? null,
            toggleCenterX: toggle ? toggle.left + toggle.width / 2 : null,
          };
        });
        assert.ok(
          collapsedMiaBrandOrder.homeBottom !== null && collapsedMiaBrandOrder.toggleTop !== null &&
          collapsedMiaBrandOrder.toggleTop >= collapsedMiaBrandOrder.homeBottom - 1 &&
          Math.abs(collapsedMiaBrandOrder.homeCenterX - collapsedMiaBrandOrder.toggleCenterX) < 1,
          "The compact MIΛ collapse control must sit below and centred under the Study Space logo."
        );
        const collapsedMiaCanvasWidth = await page.locator(".mia-studio-shell").evaluate(element => element.getBoundingClientRect().width);
        assert.ok(collapsedMiaCanvasWidth > expandedMiaCanvasWidth + 100, "MIΛ's main canvas must reclaim the width released by the outer navigation rail.");
        await assertHoverTransition(sidebar.locator(".sidebar-nav-slot .nav-item").first(), "MIΛ collapsed system-navigation icon");
        await sidebar.getByRole("button", { name: "Expand left navigation" }).click();
        await page.waitForFunction(() => !document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));
        await page.waitForTimeout(450);
        await assertHoverTransition(page.locator(".mia-history-toggle"), "MIΛ conversation-history control");
        const embeddedBox = await page.locator(".mia-studio-shell").boundingBox();
        const viewportHeight = await page.evaluate(() => window.innerHeight);
        assert.ok(embeddedBox && embeddedBox.height >= viewportHeight - 60 && embeddedBox.height <= viewportHeight - 10, "MIΛ should fill the available viewport with a small rounded screen inset.");

        // Reproduce the learner's 1366×768 laptop layout and assert that no
        // unused companion column steals width from the conversation.
        await page.setViewportSize({ width: 1366, height: 768 });
        await page.waitForTimeout(180);
        const laptopLayout = await page.evaluate(() => {
          const rect = selector => {
            const element = document.querySelector(selector);
            if (!element) return null;
            const box = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return {
              x: box.x, y: box.y, width: box.width, height: box.height,
              right: box.right, bottom: box.bottom,
              display: style.display, columns: style.gridTemplateColumns,
              fontSize: style.fontSize, background: style.backgroundColor,
              borderTopWidth: style.borderTopWidth,
            };
          };
          const shell = document.querySelector(".mia-studio-shell");
          const help = document.querySelector(".mia-help-options");
          const card = document.querySelector(".mia-featured-option");
          const profile = document.querySelector(".profile-card-main");
          const profileCard = document.querySelector(".sidebar-bottom .profile-card-with-id");
          const profileStyle = profile ? getComputedStyle(profile) : null;
          return {
            viewport: { width: innerWidth, height: innerHeight },
            documentWidth: document.documentElement.scrollWidth,
            shell: rect(".mia-studio-shell"),
            columns: shell ? getComputedStyle(shell).gridTemplateColumns.split(" ").length : 0,
            history: rect(".mia-history-drawer"),
            chat: rect(".mia-chat-main"),
            help: rect(".mia-help-options"),
            card: rect(".mia-featured-option"),
            cardTitle: rect(".mia-featured-option .mia-help-option-copy strong"),
            cardDescription: rect(".mia-featured-option .mia-help-option-copy small"),
            studyPanel: rect(".mia-study-panel"),
            profileCard: rect(".sidebar-bottom .profile-card-with-id"),
            profileButton: rect(".profile-card-main"),
            profileName: rect(".profile-card-main .profile-copy strong"),
            profileSchool: rect(".profile-card-main .profile-copy>span"),
            profileBackground: profileStyle?.backgroundColor ?? null,
            profileBorderWidth: profileStyle?.borderTopWidth ?? null,
            footerBottom: document.querySelector(".sidebar-bottom")?.getBoundingClientRect().bottom ?? null,
          };
        });
        console.log("Student MIΛ 1366×768 laptop layout:", JSON.stringify(laptopLayout));
        const miaArtifactDir = "artifacts/mia-responsive";
        await mkdir(miaArtifactDir, { recursive: true });
        await page.screenshot({ path: `${miaArtifactDir}/student-mia-desktop-1366x768.png`, fullPage: false, animations: "disabled" });
        assert.equal(laptopLayout.columns, 2, "The desktop MIΛ canvas must have only its history rail and conversation columns.");
        assert.ok(laptopLayout.chat && laptopLayout.shell && laptopLayout.chat.right >= laptopLayout.shell.right - 2, "The conversation must extend to the right edge of the MIΛ workspace.");
        assert.ok(laptopLayout.help && laptopLayout.help.width <= laptopLayout.chat.width + 2, "The learning start panel must remain contained inside the conversation column.");
        assert.ok(laptopLayout.chat.width >= laptopLayout.shell.width * 0.66, "The conversation must receive the majority of the desktop workspace.");
        assert.ok(!laptopLayout.studyPanel || laptopLayout.studyPanel.display === "none", "An unused companion panel must not reserve or occupy a third column.");
        assert.ok(laptopLayout.card && laptopLayout.card.width >= 190, "Learning starter cards must have enough width for readable titles and descriptions.");
        assert.ok(laptopLayout.cardDescription && laptopLayout.cardDescription.width >= 140, "Learning card descriptions must use the full card width instead of a narrow icon-and-arrow column.");
        assert.ok(Number.parseFloat(laptopLayout.cardTitle?.fontSize || "0") >= 12, "Learning card titles must be at least 12px.");
        assert.ok(Number.parseFloat(laptopLayout.cardDescription?.fontSize || "0") >= 10, "Learning card descriptions must be at least 10px.");
        assert.ok(laptopLayout.profileCard && laptopLayout.profileButton && laptopLayout.profileButton.width >= 150, "The learner identity card must use the full available sidebar width.");
        assert.equal(laptopLayout.profileBorderWidth, "0px", "The learner profile action must not render a browser-default button border.");
        assert.equal(laptopLayout.profileBackground, "rgba(0, 0, 0, 0)", "The learner profile action must not render a default grey button background.");
        assert.ok(Number.parseFloat(laptopLayout.profileName?.fontSize || "0") >= 12, "The learner name must remain readable in the sidebar.");
        assert.ok(Number.parseFloat(laptopLayout.profileSchool?.fontSize || "0") >= 10, "The learner's school or institution must remain readable in the sidebar.");
        assert.ok(laptopLayout.footerBottom !== null && laptopLayout.footerBottom <= 768, "The install, profile and sync area must stay inside the visible sidebar.");
        assert.ok(laptopLayout.documentWidth <= 1367, "The corrected desktop MIΛ layout must not introduce horizontal page overflow.");
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.waitForTimeout(100);
      }
      previousDesktopDestination = destination;
    }

    // Clear the first-run privacy panel before testing navigation hit targets.
    const privacyReject = page.getByRole("button", { name: "Reject non-essential", exact: true });
    if (await privacyReject.isVisible().catch(() => false)) {
      await privacyReject.click();
      await page.waitForTimeout(150);
    }

    // Revisit every primary destination at a narrow Android-sized viewport.
    await page.setViewportSize({ width: 390, height: 844 });
    let normalMobileFooter = null;
    for (const destination of destinations) {
      const openMenuButton = page.getByRole("button", { name: "More", exact: true });
      if (await openMenuButton.isVisible().catch(() => false)) {
        await openMenuButton.click();
      } else {
        await page.getByRole("button", { name: "More", exact: true }).click();
      }
      await page.waitForFunction(() => document.querySelector("#student-navigation-drawer")?.classList.contains("sidebar-open"));
      await delay(350);
      if (destination === "Today's Session") {
        normalMobileFooter = await readSidebarFooterMetrics();
      }
      await sidebar.getByRole("button", { name: destination, exact: true }).click();
      await page.waitForFunction(
        (expected) => document.querySelector(".page-content")?.getAttribute("data-page") === expected,
        destination,
      );
      await page.waitForFunction(() => !document.querySelector('[data-route-chunk-loading="true"]'));
      assert.equal(await page.locator(".topbar").count(), 0, `${destination} must not render a redundant global toolbar on mobile.`);
      if (destination === "Settings") {
        assert.equal(await page.locator(".student-notifications-settings").isVisible(), true, "Notifications should be available inside Settings.");
      }
      if (destination === "MIΛ") {
        const miaMobileFooter = await readSidebarFooterMetrics();
        console.log("MIΛ mobile sidebar footer metrics", JSON.stringify({ miaMobileFooter, normalMobileFooter }));
        for (const key of ["footer", "install", "profile", "profileAction", "avatar"]) {
          assertSidebarMetricParity(
            miaMobileFooter[key],
            normalMobileFooter?.[key],
            `MIΛ mobile sidebar ${key}`,
          );
        }
        assert.notEqual(miaMobileFooter.install?.display, "none", "MIΛ mobile drawer must keep Install visible.");
        assert.notEqual(miaMobileFooter.profile?.display, "none", "MIΛ mobile drawer must keep Profile visible.");
        assert.equal(await page.locator(".topbar").count(), 0, "MIΛ must not render the duplicate Student global toolbar on mobile.");
        assert.equal(await page.locator(".mia-header").isVisible(), true, "MIΛ must retain its own mobile workspace header.");
        assert.equal(await page.locator(".page-footer").isVisible(), false, "MIΛ should not render a redundant outer page footer.");
        assert.equal(await page.locator(".mia-history-toggle").isVisible(), true, "Mobile MIΛ should expose one conversation-history control in its own header.");
        await page.waitForFunction(() => document.querySelector(".mia-studio-shell")?.classList.contains("mia-history-collapsed"), null, { timeout: 3000 });
        const mobileHistoryState = await page.locator(".mia-history-drawer").evaluate(drawer => {
          const shell = drawer.closest(".mia-studio-shell");
          const style = getComputedStyle(drawer);
          const rect = drawer.getBoundingClientRect();
          return {
            shellClass: shell?.className || "",
            appShellClass: drawer.closest(".app-shell")?.className || "",
            mobileMatch: matchMedia("(max-width:760px)").matches,
            visibility: style.visibility,
            display: style.display,
            transform: style.transform,
            left: rect.left,
            width: rect.width
          };
        });
        console.log("Student MIΛ mobile history state:", JSON.stringify(mobileHistoryState));
        assert.equal(await page.locator(".mia-history-drawer").isVisible(), false, "Mobile history should start tucked away so the conversation gets the full screen.");
        assert.equal(await page.locator(".mia-navigation-menu").count(), 0, "MIΛ must not introduce a second system navigation menu.");
        await page.getByRole("button", { name: "Show conversation history" }).click();
        await page.locator(".mia-history-drawer").waitFor({ state: "visible" });
        assert.equal(await page.locator(".mia-history-scrim").isVisible(), true, "Opening history should provide a dismissible drawer scrim.");
        const mobileScrollSurfaces = await page.evaluate(() => ({
      root: getComputedStyle(document.documentElement).overflowY,
      main: getComputedStyle(document.querySelector(".main-area-mia")).overflowY,
      page: getComputedStyle(document.querySelector(".main-area-mia .page-content")).overflowY,
      transcript: getComputedStyle(document.querySelector(".mia-messages")).overflowY,
      history: getComputedStyle(document.querySelector(".mia-history-list")).overflowY,
    }));
    assert.equal(mobileScrollSurfaces.main, "hidden", "The MIΛ outer workspace must not have vertical scrolling.");
    assert.equal(mobileScrollSurfaces.page, "hidden", "The MIΛ page wrapper must not have vertical scrolling.");
    assert.equal(mobileScrollSurfaces.transcript, "auto", "The conversation transcript is the vertical scroll surface.");
    assert.equal(mobileScrollSurfaces.history, "auto", "The conversation list must scroll vertically inside its drawer.");
    await page.locator(".mia-history-scrim").click({ position: { x: 330, y: 420 } });
        await page.locator(".mia-history-drawer").waitFor({ state: "hidden" });
        assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1), "MIΛ should fit the visible mobile viewport without an outer page scrollbar.");
        await page.getByRole("button", { name: "More", exact: true }).click();
        await page.waitForFunction(() => document.querySelector("#student-navigation-drawer")?.classList.contains("sidebar-open"));
        await sidebar.getByRole("button", { name: "Languages", exact: true }).click();
        await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Languages");
        assert.equal(await page.locator(".topbar").count(), 0, "Leaving MIΛ should not restore a redundant global toolbar.");
        const mobileReturnHandoff = await page.evaluate(() => ({
          stillMia: document.querySelector(".app-shell")?.classList.contains("app-shell-mia") ?? false,
          hasWholePageReveal: document.querySelector(".page-content")?.classList.contains("ss-motion-reveal") ?? false,
        }));
        assert.equal(mobileReturnHandoff.stillMia, false, "Leaving mobile MIΛ must restore the shared Student app shell.");
        assert.equal(mobileReturnHandoff.hasWholePageReveal, false, "Leaving mobile MIΛ must not replay the whole-page reveal.");
      } else {
        await delay(350);
        const geometry = await page.locator(".main-area").evaluate((element) => ({
          width: element.clientWidth,
          scrollWidth: element.scrollWidth,
        }));
        assert.ok(
          geometry.scrollWidth <= geometry.width + 1,
          `${destination} should not overflow horizontally at a 390px viewport (scrollWidth ${geometry.scrollWidth}, width ${geometry.width}).`,
        );
        await page.setViewportSize({ width: 320, height: 720 });
        await delay(100);
        const narrowGeometry = await page.locator(".main-area").evaluate((element) => ({
          width: element.clientWidth,
          scrollWidth: element.scrollWidth,
        }));
        assert.ok(
          narrowGeometry.scrollWidth <= narrowGeometry.width + 1,
          `${destination} should not overflow horizontally at a 320px viewport (scrollWidth ${narrowGeometry.scrollWidth}, width ${narrowGeometry.width}).`,
        );
        await page.setViewportSize({ width: 390, height: 844 });
      }
    }

    // Capture a responsive visual audit for the two new gamification screens.
    // The artifact is reviewed separately; these assertions are not presented as educator approval.
    const screenshotRoot = "artifacts/gamification-responsive";
    await mkdir(screenshotRoot, { recursive: true });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((nextTheme) => {
        document.documentElement.dataset.theme = nextTheme;
        localStorage.setItem("studyspace-theme", nextTheme);
      }, theme);
      for (const width of [280, 300, 320, 360, 375, 390, 430, 768, 820, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
        for (const destination of ["Games", "My Level & Badges"]) {
          const moreButton = page.getByRole("button", { name: "More", exact: true });
          if (await moreButton.isVisible()) {
            await moreButton.click();
            await page.waitForFunction(() => document.querySelector("#student-navigation-drawer")?.classList.contains("sidebar-open"));
          }
          await sidebar.getByRole("button", { name: destination, exact: true }).click();
          await page.waitForFunction(
            (expected) => document.querySelector(".page-content")?.getAttribute("data-page") === expected,
            destination,
          );
          await page.waitForFunction(() => !document.querySelector('[data-route-chunk-loading="true"]'));
          await page.evaluate(() => {
            window.scrollTo(0, 0);
            document.querySelector(".main-area")?.scrollTo(0, 0);
            document.querySelector(".page-content")?.scrollTo(0, 0);
          });
          await delay(180);
          const geometry = await page.evaluate(() => ({
            viewport: window.innerWidth,
            topbarCount: document.querySelectorAll(".main-area > .topbar").length,
            documentWidth: document.documentElement.scrollWidth,
            bodyWidth: document.body.scrollWidth,
            mainWidth: document.querySelector(".main-area")?.clientWidth ?? 0,
            mainScrollWidth: document.querySelector(".main-area")?.scrollWidth ?? 0,
            contentWidth: document.querySelector(".page-content")?.clientWidth ?? 0,
            contentScrollWidth: document.querySelector(".page-content")?.scrollWidth ?? 0,
            mainTop: document.querySelector(".main-area")?.getBoundingClientRect().top ?? -1,
            sidebarPosition: getComputedStyle(document.querySelector("#student-navigation-drawer")).position,
          }));
          if (width <= 760) {
            assert.equal(geometry.sidebarPosition, "fixed", `Mobile navigation drawer must stay out of document flow at ${width}px: ${JSON.stringify(geometry)}`);
            assert.ok(geometry.mainTop <= 1, `${destination} workspace must begin at the top of the mobile viewport at ${width}px: ${JSON.stringify(geometry)}`);
          }
          assert.equal(geometry.topbarCount, 0, `${destination} must not reserve or render a redundant top toolbar at ${width}px.`);
          assert.ok(geometry.documentWidth <= width + 1, `${destination} document overflows at ${width}px in ${theme} theme: ${JSON.stringify(geometry)}`);
          assert.ok(geometry.bodyWidth <= width + 1, `${destination} body overflows at ${width}px in ${theme} theme: ${JSON.stringify(geometry)}`);
          assert.ok(geometry.mainScrollWidth <= geometry.mainWidth + 1, `${destination} workspace overflows at ${width}px in ${theme} theme: ${JSON.stringify(geometry)}`);
          assert.ok(geometry.contentScrollWidth <= geometry.contentWidth + 1, `${destination} content overflows at ${width}px in ${theme} theme: ${JSON.stringify(geometry)}`);
          const file = `${destination.toLowerCase().replaceAll(" ", "-").replaceAll("&", "and")}-${theme}-${width}`;
          await page.screenshot({ path: `${screenshotRoot}/${file}-top.png`, fullPage: false, animations: "disabled" });
          await page.evaluate(() => {
            const candidates = [
              document.querySelector(".main-area"),
              document.querySelector(".page-content"),
              document.scrollingElement,
            ].filter(Boolean);
            const target = candidates.find(element => element.scrollHeight > element.clientHeight + 1) ?? document.scrollingElement;
            if (target) target.scrollTop = target.scrollHeight;
            window.scrollTo(0, document.documentElement.scrollHeight);
          });
          await delay(180);
          await page.screenshot({ path: `${screenshotRoot}/${file}-bottom.png`, fullPage: false, animations: "disabled" });
          await page.evaluate(() => {
            window.scrollTo(0, 0);
            document.querySelector(".main-area")?.scrollTo(0, 0);
            document.querySelector(".page-content")?.scrollTo(0, 0);
          });
        }
      }
    }

    await page.setViewportSize({ width: 1280, height: 900 });
    await sidebar.getByRole("button", { name: "Settings", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Settings");

    // Student is intentionally dark-only. Verify the dark palette is active and
    // the old light/dark appearance picker is no longer offered.
    assert.equal(
      await page.evaluate(() => document.documentElement.dataset.theme),
      "dark",
      "Settings should keep the Student workspace in dark mode.",
    );
    const appearanceCard = page.locator(".student-appearance-card");
    await appearanceCard.waitFor({ state: "visible", timeout: 10000 });
    assert.equal(await appearanceCard.isVisible(), true, "Settings should show the single shared Study Space 3D appearance after its lazy-loaded settings panels resolve.");
    assert.match(await appearanceCard.innerText(), /Study Space 3D/, "The appearance card should identify the common Monitor design.");

    assert.equal(
      await page.locator(".theme-options").count(),
      0,
      "The dark-only Student app must not expose a light-theme switch.",
    );
    assert.equal(
      await page.locator(".theme-switch").count(),
      0,
      "The Student toolbar must not expose a theme toggle.",
    );

    await sidebar.getByRole("button", { name: "Open student profile settings", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "My profile");
    await delay(220);
    const crispPageRendering = await page.evaluate(() => {
      const topbar = document.querySelector(".topbar");
      const glassPanel = document.querySelector(".glass-panel");
      const pageContent = document.querySelector(".page-content");
      return {
        topbarBackdrop: topbar ? getComputedStyle(topbar).backdropFilter : "missing",
        panelBackdrop: glassPanel ? getComputedStyle(glassPanel).backdropFilter : "missing",
        pageTransform: pageContent ? getComputedStyle(pageContent).transform : "missing",
        pageClipPath: pageContent ? getComputedStyle(pageContent).clipPath : "missing",
      };
    });
    assert.equal(crispPageRendering.topbarBackdrop, "missing", "The Student shell should not render a redundant global toolbar.");
    assert.match(crispPageRendering.panelBackdrop, /blur\(8px\)/, "The Student sidebar may use a restrained glass blur while text-heavy page content remains sharp.");
    assert.equal(crispPageRendering.pageTransform, "none", "Page transitions must not transform the full text layer.");
    assert.equal(crispPageRendering.pageClipPath, "none", "Page transitions must not clip/re-rasterise the whole page.");


    await page.setViewportSize({ width: 1024, height: 768 });
    assert.equal(await page.getByRole("navigation", { name: "Quick navigation" }).isVisible(), false, "Tablet layout should use the desktop navigation.");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Tablet layout should not overflow horizontally.");

    await page.setViewportSize({ width: 390, height: 844 });
    const quickNav = page.getByRole("navigation", { name: "Quick navigation" });
    assert.equal(await quickNav.isVisible(), true, "Mobile quick navigation should be visible.");
    await quickNav.getByRole("button", { name: "Learn", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Learning Studio");
    await quickNav.getByRole("button", { name: "More", exact: true }).click();
    assert.ok(
      await sidebar.evaluate((element) => element.classList.contains("sidebar-open")),
      "The floating More control should open the navigation drawer.",
    );
    await sidebar.getByRole("button", { name: "Study Materials & Resources", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Study Materials & Resources");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Mobile resources layout should not overflow horizontally.");

    await quickNav.getByRole("button", { name: "Planner", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Planner");
    await quickNav.getByRole("button", { name: "Tests", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Study & Exams");
    await page.getByRole("button", { name: "More", exact: true }).click();
    assert.ok(await sidebar.evaluate((element) => element.classList.contains("sidebar-open")), "The floating More control should expose the full navigation drawer.");
    await sidebar.getByRole("button", { name: "MIΛ", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".app-shell")?.classList.contains("app-shell-mia"));
    assert.ok(await page.locator(".app-shell-mia").count(), "MIΛ should open inside the existing Student app shell.");
    assert.equal(await page.locator(".topbar").count(), 0, "MIΛ must use its own header without the duplicate Student toolbar.");
    assert.equal(await page.locator(".page-footer").isVisible(), false, "The dedicated MIΛ workspace should hide the surrounding page footer.");
    assert.equal(await sidebar.isVisible(), false, "The Student system menu should remain closed until the learner requests it.");
    assert.equal(await page.locator(".mia-history-toggle").isVisible(), true, "MIΛ should have one explicit history toggle.");
    assert.equal(await page.locator(".mia-history-drawer").isVisible(), false, "Mobile history should start closed by default.");
    assert.equal(await page.locator(".mia-navigation-menu").count(), 0, "MIΛ must not render an independent system-navigation menu.");
    await page.getByRole("button", { name: "Show conversation history" }).click();
    await page.locator(".mia-history-drawer").waitFor({ state: "visible" });
    const historyDrawerBox = await page.locator(".mia-history-drawer").boundingBox();
    assert.ok(historyDrawerBox && historyDrawerBox.x >= -1 && historyDrawerBox.width <= 310, "The mobile history drawer must open within the viewport.");
    await page.locator(".mia-history-scrim").click({ position: { x: 330, y: 420 } });
    await page.locator(".mia-history-drawer").waitFor({ state: "hidden" });
    assert.equal(await page.locator(".mia-header-context strong").innerText(), "Your learning space", "MIΛ should open a fresh chat by default.");
    assert.equal(await page.locator(".mia-message-row.is-user").count(), 0, "MIΛ must not restore the previous transcript automatically.");
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1), "The MIΛ page must not scroll as a whole on mobile.");

    // Every visit to MIΛ starts on a fresh chat. Older conversations remain
    // in the history rail and are restored only when the learner selects one.
    await page.locator(".mia-start-hero").waitFor({ state: "visible" });
    assert.equal(await page.locator(".mia-message-row.is-user").count(), 0, "MIΛ must not automatically restore the previous transcript.");
    assert.equal(await page.locator(".mia-header-context strong").innerText(), "Your learning space", "A fresh MIΛ entry should have the neutral new-chat title.");
    assert.equal(
      await page.locator(".mia-studio-shell").evaluate(element => getComputedStyle(element).display),
      "grid",
      "MIΛ must use its dedicated responsive workspace grid, not the app shell's older flex layout.",
    );
    const mobileHomePosition = await page.locator(".mia-start-hero").evaluate(element => {
      const scroller = element.closest(".mia-messages");
      const box = element.getBoundingClientRect();
      const viewport = scroller?.getBoundingClientRect();
      return { scrollTop: scroller?.scrollTop ?? -1, inView: Boolean(viewport && box.top < viewport.bottom && box.bottom > viewport.top) };
    });
    assert.equal(mobileHomePosition.scrollTop, 0, "Starting a new chat should return the transcript to its top.");
    assert.equal(mobileHomePosition.inView, true, "The learner greeting should be visible when a new chat opens.");
    assert.equal(await page.locator(".page-footer").isVisible(), false, "MIΛ should not show the Student page footer.");
    assert.equal(await page.locator(".mia-featured-option").count(), 6, "MIΛ should present six focused starting actions.");
    assert.equal(await page.locator(".mia-more-tools-panel").count(), 0, "Specialist study tools should stay tucked away until requested.");
    const moreTools = page.locator(".mia-more-tools-toggle");
    assert.equal(await moreTools.getAttribute("aria-expanded"), "false", "The additional study tools should start collapsed.");
    const teachingMode = page.locator(".mia-teaching-mode-select");
    assert.equal(await teachingMode.isVisible(), true, "MIΛ should expose its teaching style selector on mobile.");
    await teachingMode.selectOption("visual");
    await page.waitForFunction(() => localStorage.getItem("studyspace-mia-teaching-mode") === "visual", null, { timeout: 8000 });
    assert.equal(
      await page.evaluate(() => localStorage.getItem("studyspace-mia-teaching-mode")),
      "visual",
      "The learner's selected teaching mode should persist locally between fresh chats.",
    );
    const mobileMiaLayering = await page.evaluate(() => {
      const inspect = element => {
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          left: Math.round(rect.left * 100) / 100,
          right: Math.round(rect.right * 100) / 100,
          width: Math.round(rect.width * 100) / 100,
          position: style.position,
          display: style.display,
          cssWidth: style.width,
          maxWidth: style.maxWidth,
          minWidth: style.minWidth,
          leftRule: style.left,
          rightRule: style.right,
          marginLeft: style.marginLeft,
          marginRight: style.marginRight,
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
          boxSizing: style.boxSizing,
          gridTemplateColumns: style.gridTemplateColumns,
        };
      };
      const shell = document.querySelector(".mia-studio-shell");
      const history = document.querySelector(".mia-history-drawer");
      const chat = document.querySelector(".mia-chat-main");
      const main = document.querySelector(".app-shell-mia > .main-area.main-area-mia");
      const page = main?.querySelector(":scope > .page-content");
      return {
        shellColumns: getComputedStyle(shell).gridTemplateColumns,
        historyPosition: getComputedStyle(history).position,
        chatWidth: chat?.getBoundingClientRect().width ?? 0,
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.clientWidth,
        body: inspect(document.body),
        appShell: inspect(document.querySelector(".app-shell")),
        miaRoot: inspect(document.querySelector(".app-shell-mia")),
        mainArea: inspect(main),
        pageContent: inspect(page),
        miaShell: inspect(shell),
        chat: inspect(chat),
        ancestors: (() => {
          const result = [];
          let node = chat;
          for (let i = 0; node && i < 8; i++, node = node.parentElement) {
            result.push({ tag: node.tagName, className: node.className?.toString?.() ?? "", ...inspect(node) });
          }
          return result;
        })(),
      };
    });
    console.log("MIΛ mobile layout diagnostics:", JSON.stringify(mobileMiaLayering));
    const miaDiagnosticRoot = "artifacts/mia-responsive";
    await mkdir(miaDiagnosticRoot, { recursive: true });
    await page.screenshot({ path: `${miaDiagnosticRoot}/student-mia-mobile-debug.png`, fullPage: false, animations: "disabled" });
    assert.match(mobileMiaLayering.shellColumns, /^\d+(\.\d+)?px?$/ , "Mobile MIΛ should use one chat column, not reserve width for an always-visible history rail.");
    assert.equal(mobileMiaLayering.historyPosition, "absolute", "Mobile history must stay contained within the MIΛ workspace so it cannot cover Student navigation.");
    assert.ok(mobileMiaLayering.chatWidth >= mobileMiaLayering.viewportWidth - 30, "The conversation should receive nearly the full mobile width.");

    const miaScreenshotRoot = "artifacts/mia-responsive";
    await mkdir(miaScreenshotRoot, { recursive: true });
    await page.screenshot({ path: `${miaScreenshotRoot}/student-mia-mobile-home.png`, fullPage: false, animations: "disabled" });

    await moreTools.click();
    assert.equal(await moreTools.getAttribute("aria-expanded"), "true", "The additional study tools should open accessibly.");
    assert.ok(await page.locator(".mia-additional-option").count() >= 8, "The expandable area should retain the full specialist learning toolkit.");
    assert.equal(await page.locator(".mia-composer").isVisible(), true, "The message composer must stay anchored and visible on mobile.");
    assert.equal(await page.locator(".mia-footnote").isVisible(), false, "Mobile MIΛ should keep the composer free of extra helper text.");
    await page.getByRole("button", { name: "Show conversation history" }).click();
    await page.locator(".mia-history-drawer").waitFor({ state: "visible" });
    const historyScrollStyle = await page.locator(".mia-history-list").evaluate(element => ({
      scrollbar: getComputedStyle(element).scrollbarWidth,
      overflowY: getComputedStyle(element).overflowY,
    }));
    assert.equal(historyScrollStyle.scrollbar, "thin", "MIΛ history should use a discreet scrollbar.");
    assert.equal(historyScrollStyle.overflowY, "auto", "MIΛ history should scroll vertically inside its drawer.");
    await page.locator(".mia-history-scrim").click({ position: { x: 330, y: 420 } });
    await page.locator(".mia-history-drawer").waitFor({ state: "hidden" });
    const miaInput = page.locator(".mia-composer textarea");
    const idleComposerHeight = await miaInput.evaluate(element => element.getBoundingClientRect().height);
    await miaInput.fill("First line of a study question\\nSecond line with more detail\\nThird line to exercise the expanding composer.");
    await page.waitForFunction(() => {
      const input = document.querySelector(".mia-composer textarea");
      return Boolean(input && input.getBoundingClientRect().height > 66);
    }, null, { timeout: 3000 });
    const expandedComposerHeight = await miaInput.evaluate(element => element.getBoundingClientRect().height);
    assert.ok(expandedComposerHeight > idleComposerHeight + 12, "The MIΛ composer should grow to fit a multi-line draft.");
    assert.equal((await miaInput.inputValue()).split("\\n").length, 3, "Shift+Enter-style line breaks should remain in the draft.");
    await miaInput.fill("");
    await page.waitForFunction(() => {
      const input = document.querySelector(".mia-composer textarea");
      return Boolean(input && input.getBoundingClientRect().height <= 56);
    }, null, { timeout: 3000 });
    assert.equal(await miaInput.inputValue(), "", "Clearing a draft should return the composer to its compact height.");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "The MIΛ mobile start screen should not overflow horizontally.");
    await page.screenshot({ path: `${miaScreenshotRoot}/student-mia-mobile-tools.png`, fullPage: false, animations: "disabled" });

    await page.setViewportSize({ width: 1280, height: 900 });
    const miaShell = page.locator(".mia-studio-shell");
    assert.ok(await miaShell.isVisible(), "The MIΛ workspace should remain visible at desktop width.");
    assert.equal(await page.locator(".topbar").count(), 0, "MIΛ should keep the redundant Student toolbar out of the desktop workspace.");
    assert.equal(await sidebar.isVisible(), true, "The Student navigation should stay visible beside embedded MIΛ.");
    assert.equal(await page.locator(".page-footer").isVisible(), false, "MIΛ should not show the outer Student footer.");
    const miaMainArea = page.locator(".main-area-mia");
    const expandedMiaMain = await miaMainArea.boundingBox();
    const expandedMiaWorkspace = await miaShell.boundingBox();
    const expandedMiaSidebar = await sidebar.boundingBox();
    const desktopLayoutDiagnostics = await page.evaluate(() => {
      const root = document.querySelector(".app-shell-mia");
      const systemSidebar = document.querySelector(".app-shell-mia > .sidebar");
      const main = document.querySelector(".app-shell-mia > .main-area.main-area-mia");
      const rect = (element) => {
        const box = element?.getBoundingClientRect();
        return box ? { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, bottom: box.bottom } : null;
      };
      const mainStyle = main ? getComputedStyle(main) : null;
      const rootStyle = root ? getComputedStyle(root) : null;
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        rootClass: root?.className ?? null,
        rootRect: rect(root),
        sidebarRect: rect(systemSidebar),
        mainRect: rect(main),
        mainStyle: mainStyle ? {
          position: mainStyle.position, left: mainStyle.left, right: mainStyle.right,
          width: mainStyle.width, marginLeft: mainStyle.marginLeft,
          gridColumn: mainStyle.gridColumn, transform: mainStyle.transform,
          display: mainStyle.display, zIndex: mainStyle.zIndex,
        } : null,
        rootStyle: rootStyle ? {
          display: rootStyle.display, gridTemplateColumns: rootStyle.gridTemplateColumns,
          position: rootStyle.position,
        } : null,
        parentClass: main?.parentElement?.className ?? null,
      };
    });
    console.log("MIΛ desktop layout diagnostics:", JSON.stringify(desktopLayoutDiagnostics));
    await page.screenshot({ path: `${miaScreenshotRoot}/student-mia-desktop-preflight.png`, fullPage: false, animations: "disabled" });
    assert.ok(
      expandedMiaMain && expandedMiaSidebar &&
      expandedMiaMain.x >= expandedMiaSidebar.x + expandedMiaSidebar.width + 15,
      "Expanded MIΛ must begin to the right of the full system sidebar: " + JSON.stringify(desktopLayoutDiagnostics),
    );
    assert.ok(expandedMiaWorkspace && expandedMiaMain && expandedMiaWorkspace.x >= expandedMiaMain.x, "The MIΛ history and transcript must remain inside the resized main area.");
    await page.getByRole("button", { name: "Collapse left navigation" }).click();
    await page.waitForFunction(() => document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));
    await delay(460);
    assert.ok((await sidebar.boundingBox())?.width <= 82, "The Student navigation should collapse cleanly while MIΛ is open.");
    assert.equal(await page.locator(".topbar").count(), 0, "Collapsing the Student sidebar must not add the duplicate MIΛ toolbar.");
    assert.equal(await page.getByRole("button", { name: "Expand left navigation" }).isVisible(), true, "The MIΛ route must retain the Student sidebar expand control.");
    const collapsedMiaMain = await miaMainArea.boundingBox();
    const collapsedMiaWorkspace = await miaShell.boundingBox();
    const collapsedLayoutDiagnostics = await page.evaluate(() => {
      const root = document.querySelector(".app-shell-mia");
      const systemSidebar = document.querySelector(".app-shell-mia > .sidebar");
      const main = document.querySelector(".app-shell-mia > .main-area.main-area-mia");
      const rect = (element) => {
        const box = element?.getBoundingClientRect();
        return box ? { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, bottom: box.bottom } : null;
      };
      const rootStyle = root ? getComputedStyle(root) : null;
      const mainStyle = main ? getComputedStyle(main) : null;
      return {
        rootClass: root?.className ?? null,
        rootRect: rect(root),
        rootGrid: rootStyle ? { columns: rootStyle.gridTemplateColumns, columnGap: rootStyle.columnGap, paddingLeft: rootStyle.paddingLeft, paddingRight: rootStyle.paddingRight } : null,
        sidebarRect: rect(systemSidebar),
        mainRect: rect(main),
        mainPosition: mainStyle ? { position: mainStyle.position, left: mainStyle.left, gridColumn: mainStyle.gridColumn, width: mainStyle.width } : null,
      };
    });
    console.log("MIΛ collapsed layout diagnostics:", JSON.stringify(collapsedLayoutDiagnostics));
    await page.screenshot({ path: `${miaScreenshotRoot}/student-mia-desktop-collapsed.png`, fullPage: false, animations: "disabled" });
    assert.ok(
      collapsedMiaMain && expandedMiaMain && collapsedMiaMain.x < expandedMiaMain.x - 120,
      "MIΛ must move left when the system sidebar collapses: " + JSON.stringify(collapsedLayoutDiagnostics),
    );
    assert.ok(collapsedMiaMain && expandedMiaMain && collapsedMiaMain.width > expandedMiaMain.width + 120, "MIΛ must gain the space released by the collapsed system sidebar.");
    assert.ok(collapsedMiaWorkspace && expandedMiaWorkspace && collapsedMiaWorkspace.width > expandedMiaWorkspace.width + 120, "The history and chat grid must widen with the available workspace.");
    const collapsedHistoryAndChat = await page.evaluate(() => {
      const history = document.querySelector(".mia-history-drawer")?.getBoundingClientRect();
      const chat = document.querySelector(".mia-chat-main")?.getBoundingClientRect();
      return { historyRight: history?.right ?? 0, chatLeft: chat?.left ?? 0 };
    });
    assert.ok(collapsedHistoryAndChat.chatLeft >= collapsedHistoryAndChat.historyRight - 1, "The transcript must remain beside the history rail after sidebar collapse.");
    await page.getByRole("button", { name: "Expand left navigation" }).click();
    await page.waitForFunction(() => !document.querySelector(".app-shell")?.classList.contains("app-shell-sidebar-collapsed"));
    await delay(460);
    const restoredMiaMain = await miaMainArea.boundingBox();
    const restoredMiaWorkspace = await miaShell.boundingBox();
    assert.ok(restoredMiaMain && expandedMiaMain && Math.abs(restoredMiaMain.x - expandedMiaMain.x) < 3, "Expanding the system sidebar must restore MIΛ to the correct right-hand position.");
    assert.ok(restoredMiaWorkspace && expandedMiaWorkspace && Math.abs(restoredMiaWorkspace.width - expandedMiaWorkspace.width) < 3, "MIΛ must shrink back smoothly when the system sidebar expands.");
    const miaDesktopBox = await miaShell.boundingBox();
    assert.ok(miaDesktopBox && miaDesktopBox.height >= 840 && miaDesktopBox.height <= 880, "Desktop MIΛ should use the available viewport height with a rounded inset.");
    assert.ok(miaDesktopBox && miaDesktopBox.x > 240, "The MIΛ workspace should sit inside the Student content area, to the right of the app sidebar.");
    await page.waitForFunction(() => document.querySelector(".mia-studio-shell")?.classList.contains("mia-history-fixed"), null, { timeout: 5000 });
    assert.equal(await miaShell.evaluate(element => getComputedStyle(element).display), "grid", "The desktop shell must remain a real CSS grid.");
    const desktopDiagnostics = await page.evaluate(() => {
      const shell = document.querySelector(".mia-studio-shell");
      const rail = document.querySelector(".mia-history-drawer");
      const matchedGridRules = [];
      const inspectRules = (rules, mediaActive = true) => {
        for (const rule of rules) {
          if (rule.conditionText && window.matchMedia(rule.conditionText).matches === false) continue;
          if (rule.selectorText && rule.style?.getPropertyValue("grid-template-columns") && shell?.matches(rule.selectorText)) {
            matchedGridRules.push({
              selector: rule.selectorText,
              value: rule.style.getPropertyValue("grid-template-columns"),
              important: rule.style.getPropertyPriority("grid-template-columns"),
            });
          }
          if (rule.cssRules) inspectRules(rule.cssRules, mediaActive);
        }
      };
      for (const sheet of document.styleSheets) {
        try { inspectRules(sheet.cssRules); } catch { /* Ignore inaccessible cross-origin sheets. */ }
      }
      return {
        innerWidth: window.innerWidth,
        media1000: window.matchMedia("(min-width: 1000px)").matches,
        theme: document.documentElement.getAttribute("data-theme"),
        appShellClass: document.querySelector(".app-shell")?.className,
        shellClass: shell?.className,
        shellWidth: shell?.getBoundingClientRect().width,
        grid: shell ? getComputedStyle(shell).gridTemplateColumns : "",
        railWidth: rail?.getBoundingClientRect().width,
        matchedGridRules,
      };
    });
    console.log("Embedded MIΛ desktop diagnostics:", JSON.stringify(desktopDiagnostics));
    await page.waitForFunction(() => {
      const shell = document.querySelector(".mia-studio-shell");
      const firstTrack = shell ? Number.parseFloat(getComputedStyle(shell).gridTemplateColumns) : 0;
      return firstTrack >= 268;
    }, null, { timeout: 5000 });
    const desktopColumns = await miaShell.evaluate(element => getComputedStyle(element).gridTemplateColumns);
    assert.match(desktopColumns, /^286px /, "MIΛ should reserve a fixed-width conversation-history rail and use the remaining viewport for chat.");
    const desktopGeometry = await page.evaluate(() => {
      const rail = document.querySelector(".mia-history-drawer")?.getBoundingClientRect();
      const canvas = document.querySelector(".mia-chat-main")?.getBoundingClientRect();
      const composer = document.querySelector(".mia-composer")?.getBoundingClientRect();
      const note = document.querySelector(".mia-footnote")?.getBoundingClientRect();
      return { railWidth: rail?.width ?? 0, canvasLeft: canvas?.left ?? 0, railRight: rail?.right ?? 0, composerBottom: composer?.bottom ?? 0, noteTop: note?.top ?? 0 };
    });
    assert.ok(Math.abs(desktopGeometry.railWidth - 286) < 2, "The desktop history rail should occupy its designed 286px column.");
    assert.ok(desktopGeometry.canvasLeft >= desktopGeometry.railRight - 1, "The desktop conversation must sit beside—not underneath—the history rail.");
    assert.ok(desktopGeometry.composerBottom <= desktopGeometry.noteTop + 1, "The composer and its guidance must have separate, non-overlapping rows.");
    assert.ok(await page.locator(".mia-history-drawer").isVisible(), "The desktop conversation history should remain visible.");
    assert.equal(await page.locator(".mia-navigation-menu,.mia-sidebar-collapse").count(), 0, "MIΛ history must not expose a separate collapsible navigation system.");
    assert.equal(await page.locator(".mia-composer").isVisible(), true, "The message composer must stay anchored at the bottom on desktop.");
    assert.equal(await page.locator(".mia-footnote").isVisible(), true, "The composer guidance should remain visible on desktop.");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight + 1), "The MIΛ desktop surface must fit the viewport without page-level scrolling.");
    const desktopScrollSurfaces = await page.evaluate(() => ({
      main: getComputedStyle(document.querySelector(".main-area-mia")).overflowY,
      page: getComputedStyle(document.querySelector(".main-area-mia .page-content")).overflowY,
      transcript: getComputedStyle(document.querySelector(".mia-messages")).overflowY,
    }));
    assert.equal(desktopScrollSurfaces.main, "hidden");
    assert.equal(desktopScrollSurfaces.page, "hidden");
    assert.equal(desktopScrollSurfaces.transcript, "auto");
    await page.locator(".mia-header-new-chat").click();
    await page.locator(".mia-start-hero").waitFor({ state: "visible" });
    await page.waitForFunction(() => document.querySelector(".mia-messages")?.scrollTop === 0);
    const desktopHeroPosition = await page.locator(".mia-start-hero").evaluate(element => {
      const scroller = element.closest(".mia-messages");
      const box = element.getBoundingClientRect();
      const viewport = scroller?.getBoundingClientRect();
      return Boolean(viewport && box.top >= viewport.top - 1 && box.top < viewport.bottom);
    });
    assert.equal(desktopHeroPosition, true, "Desktop New chat should reveal the greeting at the top of the conversation.");
    await page.screenshot({ path: `${miaScreenshotRoot}/student-mia-desktop.png`, fullPage: false, animations: "disabled" });

    await sidebar.getByRole("button", { name: "Study & Exams", exact: true }).click();
    await page.waitForFunction(() => document.querySelector(".page-content")?.getAttribute("data-page") === "Study & Exams");
    assert.equal(await page.locator(".topbar").count(), 0, "The app shell should not restore a redundant toolbar after leaving MIΛ.");

    assert.equal(pageErrors.length, 0, `The browser reported uncaught runtime errors: ${pageErrors.join(" | ")}`);
    assert.equal(reactSuspenseErrors.length, 0, `React reported a synchronous Suspense transition error: ${reactSuspenseErrors.join(" | ")}`);
    console.log("Student browser smoke passed: authenticated shell, compact system sidebar, viewport-fitted MIΛ, permanent saved-conversation rail, fresh-chat-first entry, transcript-only vertical scrolling, rounded surfaces, privacy dismissal and PWA offline reload. Visual audits saved to artifacts/mia-responsive.");
    await context.close();
  } finally {
    if (browser) await browser.close();
    if (server.exitCode === null) server.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
