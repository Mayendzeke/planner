import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page=readFileSync("src/components/StudentFriendsPage.tsx","utf8");
const profile=readFileSync("src/components/StudentProfileEditor.tsx","utf8");

test("public profile sharing is an explicit learner-controlled opt-in",()=>{
  assert.match(page,/Share my profile, school, XP and awards/);
  assert.match(page,/set_studyspace_leaderboard_visibility/);
  assert.match(page,/p_is_visible:\s*next/);
  assert.match(page,/checked=\{shareProfile\}/);
  assert.match(page,/Off by default/);
  assert.match(profile,/Private by default/);
});

test("People You May Know only renders avatar, XP and awards returned by the visibility-gated RPC",()=>{
  assert.match(page,/get_studyspace_friend_public_details/);
  assert.match(page,/createSignedUrl/);
  assert.match(page,/details\?\.is_visible/);
  assert.match(page,/xp_total/);
  assert.match(page,/publicAchievementLine/);
  assert.match(page,/institution_type/);
});
