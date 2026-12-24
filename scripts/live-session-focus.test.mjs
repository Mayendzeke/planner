import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const focus = readFileSync("src/components/StudentLiveSessionFocus.tsx", "utf8");
const app = readFileSync("src/App.tsx", "utf8");

test("live tutor focus is based on the learner's server-side class membership and live status", () => {
  assert.match(focus, /class_session_members/);
  assert.match(focus, /\.eq\('learner_id', userId\)/);
  assert.match(focus, /class_sessions/);
  assert.match(focus, /\.eq\('status', 'live'\)/);
  assert.doesNotMatch(focus, /\.eq\('status', 'scheduled'\)/);
});

test("focus mode refreshes on realtime changes and reconnect while retaining a known lock offline", () => {
  assert.match(focus, /postgres_changes/);
  assert.match(focus, /window\.addEventListener\('online'/);
  assert.match(focus, /visibilitychange/);
  assert.match(focus, /studyspace:live-focus:/);
});

test("games and social rewards are disabled during a live lesson and the learner is returned to Today's Session", () => {
  assert.match(app, /disabled=\{focusRestricted \|\| miaUnavailable\}/);
  assert.match(app, /miaUnavailable = name === "MIΛ" && !isOnline/);
  assert.match(app, /navigateToPage\("Today's Session"\)/);
  assert.match(app, /Focus mode is active/);
});
