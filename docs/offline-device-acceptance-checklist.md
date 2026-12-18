# Study Space Student — Physical Device Offline Acceptance Checklist

**Status:** Required before PR #168 can be approved or merged  
**Feature branch:** `feature/offline-first-student-experience`  
**Scope:** Installed PWA / supported mobile browser and desktop browser  
**Important:** Run against a test learner account and non-production test content where possible. Do not use a real learner's account for destructive sign-out or storage-clear tests.

## Test record

Record the device model, operating system, browser and version, app version/commit, learner test account identifier (never record passwords), date, and tester. For every case record **Pass**, **Fail**, or **Blocked**, plus the observed result.

## A. First-time activation and session continuity

- [ ] A learner who has never verified on this device cannot enter an offline workspace by switching the device offline before first activation.
- [ ] With connectivity available, a valid learner can sign in and complete the normal account eligibility checks.
- [ ] After successful verification, close the app completely, disable connectivity, reopen it, and confirm the same learner's cached workspace opens without a new sign-in.
- [ ] Reload the installed app while offline and confirm it does not silently switch to a guest or another learner workspace.
- [ ] Restore connectivity and confirm server revalidation completes before online-only actions become available.

## B. Downloaded learning materials

- [ ] While online and eligible, save one Reading Library book for offline use.
- [ ] Save one teacher-assigned learning resource and wait until the download completes.
- [ ] Close and reopen the app with connectivity disabled.
- [ ] Open the saved book and teacher resource; confirm the full saved content is readable and no blank document viewer appears.
- [ ] Confirm a resource that was never downloaded is clearly unavailable offline and the app remains usable.
- [ ] Remove one saved offline book/resource and confirm only that device copy is removed; cloud content and reading progress remain intact.
- [ ] Confirm storage usage/quota is displayed as browser-reported information, not as a guaranteed device capacity.

## C. Offline work and reload persistence

- [ ] While offline, create or edit a permitted study note/planner item and confirm it remains after app reload.
- [ ] Update reading progress and confirm it remains after app reload.
- [ ] Complete a game and confirm the result remains pending locally; no server XP/leaderboard reward is awarded before validation.
- [ ] Create a Lab attempt and confirm it remains pending locally; no server-validated result is shown as awarded.
- [ ] Confirm offline comprehension submissions cannot be marked locally and clearly request a connection for server marking.

## D. Subscription expiry and renewal

Use a dedicated test account with server-controlled test entitlement changes. Do not change a real learner's subscription.

- [ ] Verify and download permitted materials while the test subscription is active.
- [ ] Disable connectivity before the subscription expires; after expiry, reopen the app and confirm already-downloaded learning materials and offline work remain available.
- [ ] While still offline, confirm no new online downloads or server-only services can be used.
- [ ] Restore connectivity and allow the app to verify the expired entitlement with the server.
- [ ] Confirm new downloads and subscription-dependent online services are restricted after server-confirmed expiry, while saved materials and learner work remain.
- [ ] Renew the test subscription on the server and confirm relevant online services return only after successful revalidation.

## E. Reconnect and account isolation

- [ ] Reconnect after creating offline work and confirm pending changes sync to the same learner account.
- [ ] Confirm failed sync items remain queued and retry safely after another reconnect/app foreground.
- [ ] Confirm game/Lab results are reconciled by stable IDs and are not duplicated.
- [ ] Sign out explicitly; confirm the prior learner's private in-memory workspace is no longer visible.
- [ ] Sign in as a second test learner on the same device; confirm the first learner's books, teacher files, profile, notes and pending queues are not visible.
- [ ] Sign out the second learner and verify the sign-in screen appears.
- [ ] Test the separate clear-device-and-sign-out action and confirm it clears the intended local caches without deleting cloud account records.

## F. Layout, accessibility and recovery

- [ ] Test narrow mobile portrait, mobile landscape, tablet and desktop layouts.
- [ ] Test both supported light and dark themes.
- [ ] Confirm offline/readiness/storage messages are readable and do not overlap controls.
- [ ] Confirm keyboard focus and screen-reader labels for save, cancel and remove actions.
- [ ] Simulate low storage or a failed download; confirm a clear error is shown and an existing good cached copy is not corrupted.
- [ ] Confirm a failed or interrupted download can be retried.
- [ ] Confirm the app remains usable when an optional module has not been cached.

## Release gate

Do not mark the feature ready for production until:

1. All applicable cases above pass on at least one real Android device and one desktop browser.
2. Any iOS support target is tested on a real iOS device before claiming iOS offline readiness.
3. No learner-data crossover, lost work, duplicate reward, OAuth regression or unrecoverable sync failure is observed.
4. Failures are fixed on the feature branch and CI is rerun.
5. The owner explicitly approves the PR for merge and deployment.

**This checklist is a test plan, not evidence that the physical-device tests have passed.**


## Integrated release checkpoint — 18 December 2026

The offline-first implementation has been reconciled with the already-merged assigned-teacher-resource offline cache. The current branch uses the account-partitioned Planner IndexedDB cache for assigned resources, including local removal of a saved copy without deleting the teacher's cloud original. Re-run the full CI and browser smoke suite against the integrated branch head before release. Physical-device acceptance below remains required and must be recorded on actual target devices.
