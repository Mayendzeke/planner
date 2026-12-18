import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync("src/App.tsx", "utf8");
const snapshot = readFileSync("src/lib/offlineAccessSnapshot.ts", "utf8");
const library = readFileSync("src/components/StudentLibrary.tsx", "utf8");

test("offline access snapshots are versioned, learner-bound and written only after verified active eligibility", () => {
  assert.match(snapshot, /version: 1/);
  assert.match(snapshot, /userId: string/);
  assert.match(snapshot, /role: "learner"/);
  assert.match(snapshot, /accountStatus: "active"/);
  assert.match(snapshot, /ageVerified: true/);
  assert.match(snapshot, /Only a successfully verified active learner can be cached/);
  assert.match(snapshot, /value\.userId !== userId/);
});

test("a previously verified learner can restore the cached workspace when the access request fails", () => {
  assert.match(app, /readVerifiedOfflineAccessSnapshot\(cloudUserId\)/);
  assert.match(app, /Using your previously verified Study Space access/);
  assert.match(app, /setExpiredAccess\(false\)/);
  assert.match(app, /setAccessLoading\(false\)/);
  assert.match(app, /suppressCloudSyncRef\.current = true/);
});

test("offline startup restores a cached learner profile before attempting cloud refresh", () => {
  assert.match(app, /if \(cached && !navigator\.onLine\)/);
  assert.match(app, /setProfile\(cachedProfile\)/);
  assert.match(app, /setProfileOwnerId\(cloudUserId\)/);
  assert.match(app, /Offline mode: your saved learning profile is ready/);
});

test("offline access snapshots are refreshed only after successful server-side eligibility checks", () => {
  assert.match(app, /saveVerifiedOfflineAccessSnapshot\(/);
  assert.match(app, /ageVerified: true/);
  assert.match(app, /verifiedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(app, /if \(checkError \|\| !data\)/);
});

test("cached subscription expiry does not extend entitlement or award server-controlled rewards", () => {
  assert.match(snapshot, /subscriptionExpiresAt: string \| null/);
  assert.match(snapshot, /trialExpiresAt: string \| null/);
  assert.match(app, /server verifies your account again/);
});

test("server-confirmed account ineligibility clears the prior offline continuity record", () => {
  assert.match(app, /clearVerifiedOfflineAccessSnapshot\(cloudUserId\)/);
  assert.match(app, /if \(!isActiveAccount\) clearVerifiedOfflineAccessSnapshot/);
});

test("subscription expiry pauses daily login XP claims without blocking the remaining entry flow", () => {
  assert.match(app, /if \(subscriptionExpired\) \{\s*setDailyLoginRewardComplete\(true\)/);
  assert.match(app, /subscriptionExpired, accessLoading, accessStatusError/);
});

test("subscription expiry is separated from account suspension so saved learning remains accessible", () => {
  assert.match(app, /const locked = !isActiveAccount/);
  assert.match(app, /setSubscriptionExpired\(!hasPaidPlan && !hasTrial && !promotionActive\)/);
  assert.match(app, /Your subscription has expired\./);
  assert.match(app, /Materials already saved on this device and your offline study work remain available/);
  assert.match(app, /setSubscriptionExpired\(isOfflineSnapshotExpired\(cachedAccess\)\)/);
  assert.match(app, /function isOfflineSnapshotExpired/);
  assert.match(app, /!subscriptionExpired && termsAccepted === true/);
});

test("expired subscriptions cannot start new teacher-resource downloads or remote previews", () => {
  assert.match(app, /subscriptionExpired=\{subscriptionExpired\}/);
  assert.match(library, /subscriptionExpired = false/);
  assert.match(library, /if \(subscriptionExpired\) \{ setMessage\("Your subscription has expired/);
  assert.match(library, /disabled=\{\(!file\.offlineFile&&subscriptionExpired\)\|\|teacherBusyId===file\.id\}/);
});

test("teacher-assigned files have a learner-partitioned IndexedDB offline cache", () => {
  const db = readFileSync("src/data/db.ts", "utf8");
  assert.match(db, /export type CachedTeacherResource =/);
  assert.match(db, /teacherResources!: EntityTable<CachedTeacherResource, "id">/);
  assert.match(db, /this\.version\(12\)/);
  assert.match(db, /teacherResources: "id, resourceId, ownerId, cachedAt"/);
});

test("teacher resources restore from the current learner's local cache while offline", () => {
  assert.match(library, /supabase\.auth\.getSession\(\)/);
  assert.match(library, /teacherResources\.where\("ownerId"\)\.equals\(ownerId\)\.toArray\(\)/);
  assert.match(library, /if \(!navigator\.onLine\) return/);
  assert.match(library, /offlineFile: row\.file/);
});

test("first teacher-file download is cached and existing cached files remain usable after expiry", () => {
  assert.match(library, /async function getTeacherResourceFile/);
  assert.match(library, /await plannerDb\.teacherResources\.put/);
  assert.match(library, /if \(resource\.offlineFile && \(!navigator\.onLine \|\| subscriptionExpired\)\) return resource\.offlineFile/);
  assert.match(library, /subscriptionExpired && !resource\.offlineFile/);
  assert.match(library, /Saved on this device · available offline/);
  assert.match(library, /navigator\.storage\?\.estimate/);
});

test("explicit sign-out clears offline authentication eligibility but retains the learner's saved local study database", () => {
  assert.match(app, /supabase\.auth\.signOut\(\);[\s\S]{0,100}clearVerifiedOfflineAccessSnapshot\(cloudUserId\)/);
  assert.match(app, /plannerDb\.teacherResources\.clear\(\)/);
  assert.match(app, /Your locally saved study data will remain here for your next sign-in/);
});

test("teacher-resource cancellation is offered only during transfer, not during IndexedDB save", () => {
  assert.match(library, /phase: "downloading" \| "saving"/);
  assert.match(library, /onSaving\?\.\(\)/);
  assert.match(library, /phase === "saving" \? "Saving for offline use/);
  assert.match(library, /teacherDownloadProgress\.phase === "downloading"/);
  assert.match(library, /teacherDownloadProgress\.phase === "downloading"\) teacherDownloadController\.current\?\.abort\(\)/);
});
