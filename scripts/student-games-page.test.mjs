import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const hub = readFileSync(new URL("../src/games/GamesHub.tsx", import.meta.url), "utf8");
const shell = readFileSync(new URL("../src/games/VerifiedGameShell.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/games/games.css", import.meta.url), "utf8");

test("Games is a first-class page routed to the authenticated local-first hub", () => {
  assert.match(app, /\{ name: "Games", icon: Gamepad2 \}/);
  assert.match(app, /page\s*===\s*"Games"\s*&&\s*<GamesHub\s+profile=\{profile\}\s+ownerId=\{cloudUserId\}\s*\/>/);
  assert.match(app, /page==="My Level & Badges"&&<StudentGamificationPage\/>/);
});

test("all fourteen games remain available as offline practice", () => {
  assert.match(hub, /All 14 practice games work offline/);
  assert.match(hub, /Practice · No XP/);
  assert.match(hub, /mode: "practice"/);
  assert.doesNotMatch(hub, /awaiting review/i);
});

test("verified challenges are shown only when the server confirms approved content", () => {
  assert.match(hub, /get_studyspace_game_catalog_with_availability/);
  assert.match(hub, /verifiedAvailability\[g\.key\]\s*===\s*true/);
  assert.match(hub, /VerifiedGameShell/);
  assert.match(shell, /start_studyspace_game/);
  assert.match(shell, /submit verified answer/i);
});


test("the Games screen uses calm Study Space iconography and shared DM Sans typography", () => {
  assert.doesNotMatch(hub, /Sparkles/);
  assert.match(hub, /Users/);
  assert.doesNotMatch(styles, /Manrope/);
  assert.doesNotMatch(styles, /--game-color:#/);
  assert.match(styles, /\.gm-icon\[class\*="gm-icon-"\][\s\S]*?color:#5D45C8/);
  assert.match(styles, /:root\[data-theme="dark"\] \.gm-icon\[class\*="gm-icon-"\][\s\S]*?color:#C6BCFF/);
});


test("verified XP launches require an active network connection and fall back to offline practice", () => {
  const hasVerifiedLine = hub.split("\\n").find(line => line.includes("const hasVerified ="));
  assert.ok(hasVerifiedLine);
  assert.ok(hasVerifiedLine.includes("navigator.onLine"));
  assert.ok(hub.includes("Offline mode · local practice is available."));
  assert.ok(hub.includes("Verified XP rounds need an internet connection"));
});
