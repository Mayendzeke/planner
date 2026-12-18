# Study Space Student — Offline-First Architecture

**Status:** Approved product direction; implementation plan  
**Date:** 16 December 2026  
**Base branch:** `main`  
**Feature branch:** `feature/offline-first-student-experience`

## Product decision

Study Space Student is an offline-first application. A learner who has successfully signed in on a device remains signed in on that device until they personally sign out, unless the server revokes the session or the device's local session becomes invalid. A loss of connectivity alone must not sign the learner out or make their already-cached workspace inaccessible.

The device passcode is part of the device's physical security boundary, but it is not a substitute for account isolation, secure session handling, or server-side authorization.

## Subscription policy — approved option A

If a subscription expires while the device is offline:

- Continue to allow access to learning materials that were already downloaded to that device and allow offline study/work.
- Keep locally saved work and pending submissions; never delete learner work because a subscription expired.
- Do not treat offline time as an extension or renewal of the subscription.
- On reconnection, verify the current entitlement with the server. If it has expired, restrict subscription-dependent online services and new downloads while retaining permitted local materials and work.
- If the subscription is renewed, restore the relevant online services and downloads after server verification.

A cached entitlement is a continuity record, not a way to award indefinite subscription access. Server decisions always take precedence when a connection is available.

## Existing implementation observations

The current application already has:

- Dexie / IndexedDB databases partitioned by authenticated learner ID in `src/data/db.ts`.
- Per-learner localStorage key helpers in `src/lib/studentStorage.ts`.
- A cloud synchronisation engine in `src/lib/cloudSync.ts`.
- A PWA service worker configured through `vite-plugin-pwa` in `vite.config.ts`.
- Offline reading progress and reading content caching in the Reading Library.
- Offline game result and challenge tables.
- A basic PWA smoke test that confirms the app shell and Student entry screen can load offline.

The current design is not yet fully offline-first. In particular:

1. The access gate in `src/App.tsx` requires a successful online profile read and currently treats an access-check failure as a lockout.
2. Profile restoration currently requires cloud reads for the profile, goals and subjects even when a valid learner-specific local profile cache exists.
3. A signed-in Supabase session may be restored locally, but the application does not yet have a complete offline access snapshot that allows a previously verified learner to enter the cached workspace safely.
4. The PWA precache explicitly excludes multiple lazy-loaded learning chunks. Runtime caching helps only after a chunk has previously been fetched; it does not guarantee that every required learning module is available on first offline use.
5. Existing IndexedDB learner separation is useful, but localStorage data and cached learning records must not be described as encrypted until encryption and key lifecycle are actually implemented and tested.

## Required architecture

### 1. Persistent, learner-bound device session

- Restore the Supabase session locally on application startup without requiring a network round trip.
- Keep the learner in the same account-scoped local workspace while offline.
- Do not silently fall back to a guest workspace when a previously authenticated learner's network is unavailable.
- Explicit sign-out must clear that learner's local session and private device cache according to the approved sign-out policy.
- A server-side revocation, password reset or account suspension must take effect when the device next reconnects and can verify it.
- Do not change Google OAuth origins, redirect URLs, client IDs or secrets as part of this work.

### 2. Verified offline access snapshot

Create a versioned, learner-scoped local access snapshot containing only the minimum information required to restore an already-approved learner workspace, such as:

- learner ID and Student ID;
- account eligibility / status at last successful verification;
- terms version and acceptance status;
- subscription tier and server-provided expiry timestamps;
- server verification timestamp and snapshot schema version.

Rules:

- Only write or refresh the snapshot after a successful authenticated server response.
- Never create a valid snapshot from an unverified client claim.
- If the device has never successfully verified this learner, require connectivity for first sign-in / first activation.
- When offline, permit the previously verified workspace to open using the snapshot and cached profile.
- Never use a client clock alone to extend paid entitlement or grant server-only features.
- On reconnection, refresh the snapshot before enabling online services or accepting new downloads.

### 3. Local profile and learning data

- Restore the learner's cached profile before attempting optional cloud refreshes.
- Keep all local records partitioned by learner ID.
- Keep existing offline work and pending submissions when cloud sync fails.
- Do not treat a failed cloud read as an empty dataset and do not overwrite newer cloud data with stale local data.
- Preserve existing tombstone and conflict-resolution behaviour in the sync engine.

### 4. Offline application shell and modules

- Precache the minimum complete application shell and the core modules required for the student's main navigation and offline learning.
- Provide an explicit download/offline-availability process for larger optional modules, books, PDFs, worksheets, game packs and media.
- Show which materials are downloaded and available offline.
- Keep large documents and optional engines out of the initial install where size would make first install unreliable; download them on demand and verify they are cached before marking them available offline.
- Provide a useful offline state if a non-cached optional module is opened, without crashing or losing the current workspace.

### 5. Synchronisation

- Queue local mutations durably in IndexedDB.
- Retry queued changes on reconnect, app foreground, and safe background opportunities.
- Make sync operations idempotent and scoped to the currently authenticated learner.
- Resolve conflicts using server timestamps / explicit merge rules; do not blindly overwrite cloud records.
- Preserve failed queue entries and surface a recoverable sync status.
- Do not award XP, leaderboard placement, assessment credit or other server-controlled rewards locally. Offline results remain pending until server validation.

### 6. Security and shared devices

- Maintain strict learner-specific IndexedDB and local storage namespaces.
- Do not expose private answer keys, scoring secrets, service-role credentials or privileged API keys to the client.
- Evaluate Web Crypto encryption for sensitive local records. If implemented, use a defensible key lifecycle; do not store an encryption key beside ciphertext and call that secure encryption.
- Clear the active learner's local private cache on explicit sign-out, without deleting their cloud account or cloud records.
- Ensure account switching cannot read the previous learner's in-memory data or pending queue.
- Document that browser storage can be cleared by the operating system/browser and that offline-only unsynchronised data may be lost if the device is reset or storage is evicted.

## Connectivity states

The interface should communicate three non-blocking states:

- **Online:** connected; normal cloud services available subject to verified entitlement.
- **Offline:** cached learning and offline work available; changes are saved on this device.
- **Synchronising:** pending changes are being reconciled with the server.

Connectivity loss alone must never display a subscription-expired message.

## Acceptance criteria

1. A learner who has previously signed in and verified access can close and reopen the installed app offline and reach their cached workspace without signing in again.
2. A learner who has never signed in / verified on that device cannot create an offline identity or bypass first-time account checks.
3. A learner's local profile, books and permitted learning resources remain available offline when cached.
4. Offline-created notes, planner changes, reading progress, lab attempts and game results persist across reloads and browser restarts.
5. When connectivity returns, queued changes synchronise only to the correct learner account.
6. Server-validated XP and assessment outcomes are not awarded before server validation.
7. If subscription expiry occurs while offline, previously downloaded learning materials and offline work remain accessible.
8. Once the server confirms expiry, new downloads and subscription-dependent online services are restricted; existing local work is retained.
9. Subscription renewal restores the relevant services after server verification.
10. Explicit sign-out clears the active learner's private local session/cache and returns to the sign-in screen.
11. Existing Google sign-in and Student ID sign-in continue to work without changes to OAuth configuration.
12. Production build, repository tests, and real browser offline smoke tests pass. Test desktop and mobile layouts and both supported themes as required by the Study Space Development Standard.

## Implementation sequence

1. Add a versioned verified access snapshot and tests.
2. Update startup/access restoration so a previously verified learner can enter the cached workspace offline while first-time sign-in still requires connectivity.
3. Restore the local learner profile and workspace before optional cloud refresh.
4. Audit and expand PWA precaching / offline download management for core modules and content.
5. Harden the durable sync queue, reconnect handling, and server-validation boundaries.
6. Audit sign-out, account switching, session revocation and local data cleanup.
7. Run all tests, production build and browser offline scenarios; fix all regressions before merge.

## Out of scope for this feature branch

- Changing Google OAuth credentials, origins or redirect URLs.
- Changing Supabase authentication providers or secrets.
- Deploying unrelated backend migrations or Edge Functions.
- Claiming encryption, complete offline coverage, or production readiness before tests prove it.
