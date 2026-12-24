import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("src/App.tsx", "utf8");
const card = readFileSync("src/components/OfflineReadinessCard.tsx", "utf8");
const games = readFileSync("src/games/registry.ts", "utf8");
const pwa = readFileSync("vite.config.ts", "utf8");

test("offline readiness is visible in the learner Settings page", () => {
  assert.match(app, /<OfflineReadinessCard\s+userId=\{cloudUserId\} displayName=/);
  assert.match(app, /<OfflineReadinessCard\s+userId=\{cloudUserId\} displayName=/);
});

test("offline readiness checks the core learning modules through their real lazy imports", () => {
  for (const modulePath of [
    "./LearningStudio", "./ReadingLibrary", "./StudentLibrary", "./SubjectLabs",
    "./TodaySession", "./StudentTimetable", "./AcademicCalendar", "../games/GamesHub",
  ]) {
    assert.ok(card.includes('import("' + modulePath + '")'), "Missing offline module check: " + modulePath);
  }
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

test("a fresh offline startup performs the module availability check", () => {
  assert.match(card, /window\.addEventListener\("offline"/);
  assert.match(card, /if \(!online\) void checkModules\(\)/);
  assert.match(card, /catch \{/);
  assert.match(card, /Not cached/);
});

test("offline readiness explains that code availability is separate from content downloads and online services", () => {
  assert.match(card, /does not download books, teacher files or assessment content/);
  assert.match(card, /cloud sync and new downloads still require internet access/);
  assert.match(card, /Reload while offline to verify cached availability/);
});

test("the service worker caches on-demand JavaScript chunks for repeat and offline access", () => {
  assert.match(pwa, /cacheName: "studyspace-on-demand-code-v2"/);
  assert.match(pwa, /handler: "StaleWhileRevalidate"/);
  assert.match(pwa, /maxEntries: 100/);
  assert.match(pwa, /maxAgeSeconds: 60 \* 60 \* 24 \* 30/);
});
