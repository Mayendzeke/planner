import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const app = read("src/App.tsx");
const card = read("src/components/OfflineReadinessCard.tsx");
const games = read("src/games/registry.ts");
const pwa = read("vite.config.ts");
const deviceLock = read("src/components/OfflineDeviceLock.tsx");
const deviceUnlock = read("src/lib/offlineDeviceUnlock.ts");

test("offline readiness and device-lock setup are available in learner Settings", () => {
  assert.match(app, /<OfflineReadinessCard\s+userId=\{cloudUserId\}/);
  assert.match(card, /<OfflineDeviceLockSetup appId="student"/);
  assert.match(card, /userId=\{userId\}/);
});

test("the verified learner workspace is protected by the offline device lock", () => {
  assert.match(app, /<OfflineDeviceLock appId="student" userId=\{cloudUserId\}/);
  assert.match(app, /<\/OfflineDeviceLock>/);
  assert.match(deviceLock, /const handleOffline = \(\) => \{\s*setOffline\(true\);\s*setLocked\(!isOfflineDeviceUnlockDisabled\(appId, userId\)\)/);
  assert.match(deviceLock, /if \(!navigator\.onLine && !isOfflineDeviceUnlockDisabled\(appId, userId\) && document\.visibilityState === "hidden"\)/);
  assert.match(deviceLock, /isOfflineDeviceUnlockDisabled\(appId, userId\)/);
  assert.match(deviceLock, /document\.visibilityState === "hidden"/);
  assert.match(deviceUnlock, /offline-device-unlock-disabled:v1/);
  assert.match(deviceUnlock, /export function disableOfflineDeviceUnlock/);
  assert.match(deviceLock, /await verifyOfflineDeviceUnlock\(appId, userId\)/);
  assert.match(deviceLock, /if \(!locked\) return <>\{children\}<\/>/);
});

test("offline device unlock uses the built-in platform authenticator and never collects a screen password", () => {
  assert.match(deviceUnlock, /authenticatorAttachment:\s*"platform"/);
  assert.match(deviceUnlock, /userVerification:\s*"required"/);
  assert.match(deviceUnlock, /navigator\.credentials\.create/);
  assert.match(deviceUnlock, /navigator\.credentials\.get/);
  assert.match(deviceUnlock, /crypto\.subtle\.verify/);
  assert.match(deviceLock, /private key and screen-lock secret stay with your device/i);
  assert.doesNotMatch(deviceUnlock, /localStorage\.setItem\([^\n]*(password|passcode|pattern|pin)/i);
});

test("offline navigation blocks MIΛ but keeps the local workspace routes available", () => {
  assert.match(app, /if \(nextPage === "MIΛ" && !isOnline\) return/);
  assert.match(app, /if \(!isOnline && page === "MIΛ"\) navigateToPage\("Overview"\)/);
  assert.match(app, /const miaUnavailable = name === "MIΛ" && !isOnline/);
  assert.match(app, /MIΛ needs an internet connection/);
});

test("offline readiness checks the real learning and document-reader lazy chunks", () => {
  for (const modulePath of [
    "./LearningStudio", "./ReadingLibrary", "./StudentLibrary", "./SubjectLabs",
    "./LabLearningHub", "./TodaySession", "./StudyExamsPage", "./StudentProgressPage",
    "./StudentGamesPage", "./LanguageLearningHub", "./StudentTimetable", "./AcademicCalendar",
    "./StudyReminders", "./SubjectManager", "./MathEquationStudio", "./PastPaperLibrary",
    "./PdfViewer", "./DocxViewer", "./PowerPointDocumentViewer", "./SpreadsheetViewer",
    "../games/GamesHub",
  ]) {
    assert.ok(card.includes('import("' + modulePath + '")'), "Missing offline module check: " + modulePath);
  }
  assert.doesNotMatch(card.match(/const CORE_MODULES = \[[\s\S]*?\n\];/)?.[0] ?? "", /MiaChat|MiaStudio|MiaMessageContent/);
});

test("preparing Games Hub also imports all 14 lazy game modules for offline use", () => {
  assert.match(card, /prepareOfflineGameModules/);
  assert.match(card, /Games Hub and all 14 practice games/);
  assert.match(games, /export async function prepareOfflineGameModules/);
  for (const gamePath of [
    "Target24", "MentalMath", "SequenceRunner", "GridMatch", "TheRescue", "WordSnap",
    "ContextClues", "SpellingBee", "TimeAnchor", "WhoAmI", "MemoryMatch", "ScienceSorter", "Charades", "Taboo",
  ]) {
    assert.ok(games.includes('import("./games/' + gamePath + '")'), "Missing offline game preload: " + gamePath);
  }
});

test("a fresh offline startup checks each supported learning module against the service-worker cache", () => {
  assert.match(card, /window\.addEventListener\("offline"/);
  assert.match(card, /if \(!online\) void checkModules\(\)/);
  assert.match(card, /Not cached/);
  assert.match(card, /available.*of.*CORE_MODULES\.length/);
});

test("offline readiness separates downloaded content and live services from cached application code", () => {
  assert.match(card, /does not download books, teacher files or assessment content/);
  assert.match(card, /MIΛ and AI-dependent features are intentionally not included/);
  assert.match(card, /Cloud sync and new downloads still require internet access/);
  assert.match(card, /live classes, server marking, messages, publishing and account\/payment changes also need a connection/);
});

test("the Student service worker precaches app assets and caches on-demand code while excluding MIΛ", () => {
  assert.match(pwa, /registerType: "autoUpdate"/);
  assert.match(pwa, /student-icon-192\.png/);
  assert.match(pwa, /student-icon-512\.png/);
  assert.match(pwa, /cacheName: "studyspace-on-demand-code-v2"/);
  assert.match(pwa, /handler: "StaleWhileRevalidate"/);
  assert.match(pwa, /maxEntries: 100/);
  assert.match(pwa, /maxAgeSeconds: 60 \* 60 \* 24 \* 30/);
  assert.match(pwa, /MiaChat\|MiaStudio\|MiaMessageContent/);
});


test("Student offline screen lock is exposed as a visible, accessible On/Off preference", () => {
  assert.match(card, /<OfflineDeviceLockSetup appId="student"/);
  assert.match(deviceLock, /role="switch"/);
  assert.match(deviceLock, /aria-checked=\{enabled\}/);
  assert.match(deviceLock, /aria-label="Require device screen lock for offline access"/);
  assert.match(deviceLock, /onClick=\{\(\) => enabled \? disable\(\) : void enable\(\)\}/);
  assert.match(deviceLock, /Turn off to skip device verification offline/);
  assert.match(deviceLock, /Reconnect to change this setting/);
  assert.match(deviceLock, /Anyone with access to this browser profile may open its cached Student workspace/);
  assert.match(deviceLock, /Your Study Space account sign-in, online security and existing offline access limits remain unchanged/);
  assert.match(deviceUnlock, /export function disableOfflineDeviceUnlock/);
  assert.match(deviceUnlock, /localStorage\.removeItem\(storageKey\(appId, userId\)\)/);
  assert.match(deviceUnlock, /localStorage\.setItem\(disabledStorageKey\(appId, userId\), "true"\)/);
  assert.match(deviceLock, /isOfflineDeviceUnlockDisabled\(appId, userId\)/);
  assert.match(read("src/components/offline-device-lock.css"), /\.offline-device-switch\.is-on/);
  assert.match(read("src/components/offline-device-lock.css"), /\.offline-device-switch\.is-off/);
  assert.match(read("src/components/offline-device-lock.css"), /\.offline-device-switch:focus-visible/);
  assert.match(read("src/components/offline-device-lock.css"), /prefers-reduced-motion:reduce/);
});
