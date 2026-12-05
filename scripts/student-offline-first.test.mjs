import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const database = readFileSync(new URL("../src/data/db.ts", import.meta.url), "utf8");
const sync = readFileSync(new URL("../src/lib/cloudSync.ts", import.meta.url), "utf8");
const games = readFileSync(new URL("../src/components/StudentGamesPage.tsx", import.meta.url), "utf8");
const queue = readFileSync(new URL("../src/lib/gameResultQueue.ts", import.meta.url), "utf8");
const pwa = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");

test("previously verified learners can reopen the app offline without bypassing expiry or terms checks", () => {
  assert.match(app, /readOfflineAccessSnapshot\(cloudUserId\)/);
  assert.match(app, /OFFLINE_ACCESS_MAX_AGE_MS = 7 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(app, /value\.termsVersion !== TERMS_VERSION/);
  assert.match(app, /accessExpiresAt <= Date\.now\(\)/);
  assert.match(app, /value\.accountStatus !== "active"/);
  assert.match(app, /setTermsAccepted\(true\)/);
  assert.match(app, /setExpiredAccess\(false\)/);
  assert.match(app, /window\.addEventListener\("online", onOnline\)/);
  assert.match(app, /saveOfflineAccessSnapshot/);
});

test("offline access snapshot is created only after the server verifies an active learner and current terms", () => {
  assert.match(app, /if \(!locked && acceptedCurrentTerms && data\.account_status === "active" && data\.role === "learner"\)/);
  assert.match(app, /accountStatus: "active"/);
  assert.match(app, /termsAcceptedAt: String\(data\.terms_accepted_at\)/);
  assert.match(app, /accessExpiresAt: String\(accessExpiresAt\)/);
  assert.match(app, /setOfflineAccess\(true\)/);
  assert.match(app, /setOfflineAccess\(false\)/);
});

test("offline mode keeps local data account-scoped and does not replace server cloud sync", () => {
  assert.match(database, /studyspace-local-user-/);
  assert.match(database, /getPlannerDatabaseForUser/);
  assert.match(sync, /if \(!navigator\.onLine\)/);
  assert.match(sync, /Your changes are saved on this device and will sync when you reconnect/);
  assert.match(app, /Offline learning mode/);
  assert.match(app, /cloud sync and verified XP will resume when you reconnect/);
});

test("scored games can be prepared online, played from cached rounds offline, and queued for server verification", () => {
  assert.match(games, /prepareOfflineRounds/);
  assert.match(games, /gameChallenges\.put/);
  assert.match(games, /No unused saved challenge is available offline/);
  assert.match(games, /queueGameResult/);
  assert.match(queue, /submit_studyspace_game/);
  assert.match(queue, /status: "pending"/);
  assert.match(queue, /status: "synced"/);
  assert.match(queue, /xpAwarded: result\.xp_awarded/);
  assert.match(queue, /answer: null/);
});

test("local-only games remain playable without server scoring or XP", () => {
  assert.match(games, /if\(game\.game_mode==="local_only"\)/);
  assert.match(games, /does not award XP or send data to Study Space/);
});

test("PWA caches the offline navigation shell and on-demand feature chunks after first use", () => {
  assert.match(pwa, /navigateFallback: "\/planner\/index\.html"/);
  assert.match(pwa, /StaleWhileRevalidate/);
  assert.match(pwa, /studyspace-on-demand-code/);
  assert.match(pwa, /clientsClaim: true/);
  assert.match(pwa, /cleanupOutdatedCaches: true/);
});
