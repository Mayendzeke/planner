# Study Space Student — Offline-First Architecture

**Status:** Implemented on `feature/offline-first-student-experience`; production release awaits final browser and physical-device acceptance.  
**Prepared:** 17 December 2026 · **Implementation checkpoint:** 18 December 2026  
**Scope:** Student PWA only. This design preserves the existing authentication, subscription, payment, database-permission and account-provisioning systems.

## 1. Product objective

Make Study Space Student usable as a learning workspace when connectivity is absent or unreliable. Offline support must be deliberate, account-scoped and honest about what has and has not synchronised.

The design separates:

- **Local learning capability:** content and work already stored on the device.
- **Online capability:** operations that require the server, current subscription status, cloud data or an external provider.

A subscription expiring while the device is offline must not delete or disable learning materials already downloaded to that learner's device. Expiry must restrict online services and new downloads as soon as the server can verify it.

## 2. Non-negotiable invariants

1. Never treat a network error, timeout or failed profile read as proof that a subscription is active.
2. Never make offline access depend on a client-editable expiry date.
3. Never erase downloaded content or queued learner work because a subscription expires or connectivity is lost.
4. Never expose one learner's cached content, profile, entitlement evidence or pending work to another learner on a shared device.
5. Never label queued work as cloud-saved until the server confirms it.
6. Never allow offline mode to create payments, activate subscriptions, redeem access PINs, request cloud AI, or download new cloud resources.
7. Existing server-side scoring, private answer storage, RLS, permissions and cloud reconciliation remain authoritative.
8. Do not change Google sign-in, password/session handling, account provisioning, or payment verification as part of the offline implementation.
9. Personal sign-out remains the explicit account exit. It clears the cached entitlement snapshot and private in-memory workspace while retaining the learner's local study database and downloaded materials. The separate clear-device-and-sign-out action removes the intended local caches. Account partitions must remain isolated.
10. Do not claim that a browser PWA can provide tamper-proof local storage or a hardware-backed trusted clock.

## 3. Implemented architecture

### A. App shell and static assets

Use the service worker to precache the versioned app shell, fonts, icons, essential CSS/JS chunks and offline route. Keep the existing stale-chunk recovery. On a new deployment, activate the new shell safely and avoid deleting content stores.

The offline route must render independently of cloud APIs. It should show a clear Offline status and the last successful account synchronisation time when available.

### B. Account-scoped local data layer

Keep the existing Dexie/IndexedDB foundation. Extend it through reviewed migrations rather than creating a second database or a second XP balance.

Use account-scoped records for:
- downloaded resource metadata and Blob/file payloads;
- learner-owned notes, planner edits and supported activity drafts;
- a durable outbox of pending mutations;
- sync receipts and conflict records;
- last-known account display metadata and last successful server-check metadata.

Every record must carry a stable account owner key and resource/work identifier. All reads and writes must filter by the active account. Never rely on a UI filter alone for isolation.

Do not cache private answer keys, server-only marking logic, privileged tokens, payment secrets or service-role credentials.

### C. Download manager

Introduce one explicit Download Manager for all offline-eligible resources, including teacher-assigned materials.

Download lifecycle:
1. Confirm online status and ask the server for the resource metadata and permission.
2. Fetch the file from the configured storage provider.
3. Verify successful response, expected content type and available integrity metadata (checksum where the source provides one).
4. Write the Blob and metadata atomically to the account-scoped local store.
5. Mark the resource **Available offline** only after the local write succeeds.
6. If storage is full or the write fails, report that the file is not available offline; do not show a false success.

The same manager should handle personal library files and teacher-assigned files, with a source/type field preserving their origin and permissions. Opening an already-downloaded file must resolve locally first and must not silently trigger a cloud fetch.

Show storage usage, download progress, failure/retry state, last downloaded date and a deliberate remove-download action. Removing a local copy must not delete the cloud original.

### D. Offline workspace and capability policy

Use a central capability resolver with explicit states, not scattered `navigator.onLine` checks.

Suggested states:
- **Online / verified:** current server session and entitlement check succeeded.
- **Offline / local-only:** connectivity or server unavailable; previously authenticated account has local data. Local materials and supported offline work are available. All server-dependent actions are disabled or queued where safe.
- **Online / restricted:** server is reachable and confirms that online entitlement has expired or access is otherwise restricted. Local materials and supported offline work remain available; new downloads and online services are blocked.
- **Account unavailable:** no matching locally established account context, account switch detected, or local account data is inconsistent. Do not reveal another account's cached content.

The UI must distinguish “Offline — saved on this device” from “Synced to Study Space”. A connectivity signal is advisory only; successful server responses determine whether an operation is online-authorised.

### E. Entitlement and identity boundary

The server remains the only authority for subscription status and online capabilities.

When online, the server verifies the authenticated account and returns the currently permitted online capabilities. Store only minimal account-scoped metadata needed to label the local workspace and identify its owner. Do not store a client-editable “active until” value and trust it to grant online services.

When offline:
- permit access only to the active learner's already-cached local materials and explicitly supported local activities;
- do not grant online capabilities from a cached subscription flag;
- do not attempt PIN redemption, payment activation or server-only actions;
- preserve the local workspace even if the last-known subscription end date has passed.

A browser-only application cannot reliably prove elapsed real time after a device clock rollback or a long period offline. Therefore this design deliberately does **not** use a locally calculated expiry date to grant or revoke local access to downloaded content. It also does not claim to enforce remote revocation while a device is disconnected. Once reconnected, the server check is mandatory before online capabilities return.

Device-bound cryptographic keys or signed offline grants may be evaluated as an additional account-binding control, but they are not a substitute for server authorisation and must not be represented as tamper-proof browser security. Any such mechanism requires a separate threat model and review.

### F. Offline work queue (outbox)

Write supported learner edits locally first, then enqueue a durable mutation with:
- account owner;
- entity and operation ID;
- client-generated idempotency key;
- creation timestamp for display/audit (not entitlement proof);
- base server revision/version when available;
- payload and sync status.

On reconnection:
1. Re-authenticate using the existing session flow; do not invent a new offline login bypass.
2. Fetch current account and entitlement state from the server.
3. Reconcile cloud records and local changes using existing safeguards.
4. Send only supported, authorised mutations with idempotency keys.
5. Mark each item synced only after server acknowledgement.
6. Preserve rejected or conflicting items for user resolution; never silently overwrite newer cloud data.
7. Resume safely after interruption without duplicating mutations.

Do not queue operations that cannot safely be replayed, including payment actions, PIN redemption, subscription activation, server-side assessment scoring or AI requests. Assessment attempts must use the existing server scoring path when online; if offline practice is supported, store it as an unscored local draft until the existing authorised submission flow is available.

### G. Sync and conflict policy

Use the current cloud-sync reconciliation rules as the baseline. Do not replace them with “last write wins”.

- Append-only learner activity may use idempotent inserts where the existing schema supports them.
- Editable records require server revision comparison or a field-specific merge strategy.
- A failed cloud read is not an empty cloud record.
- If the server has newer data, preserve both versions or request a learner decision; never overwrite silently.
- Keep a visible pending count and per-item failure reason.
- Sync must be account-scoped and must stop immediately if the authenticated account changes.

### H. Storage management and resilience

- Estimate available browser storage with the Storage API when supported, but handle unsupported APIs.
- Request persistent storage where supported; explain that browser/device storage can still be cleared by the user or operating system.
- Use atomic IndexedDB transactions for metadata and payload writes.
- Handle quota errors, partial downloads, corrupted blobs, browser eviction and interrupted writes.
- Do not promise permanent retention. Encourage learners to keep important work synced when online.
- Provide a clear offline library inventory and safe recovery path after a failed download.

## 4. User experience

The workspace should make capability state obvious without blocking the learner unnecessarily.

- A compact Offline indicator and “Last synced” timestamp.
- Resource badges: **Available offline**, **Online only**, **Downloading**, **Download failed**.
- Work badges: **Saved on this device**, **Waiting to sync**, **Synced**, **Needs attention**.
- Explain why online-only controls are unavailable while offline.
- Do not show an expired-subscription paywall over already-downloaded learning content while disconnected.
- When online and expired, explain that local downloads remain accessible while new downloads and online services require an active subscription.
- Never display a successful cloud-save confirmation before server acknowledgement.

## 5. Implementation sequence

### Phase 0 — safeguards and baseline
- Keep this architecture document as the approved design reference.
- Map every existing cloud-dependent action and every existing local store.
- Identify supported offline-editable entities and their server reconciliation strategy.
- Add account-isolation and failure-mode tests before enabling offline workspace access.

### Phase 1 — local resource foundation
- Create a single account-scoped resource download/cache service.
- Migrate personal resource downloads and teacher-assigned material downloads through that service.
- Add integrity, quota, partial-write and retry handling.
- Add local-first resource opening and offline library inventory.

### Phase 2 — offline workspace
- Introduce the central capability resolver and offline route.
- Allow a previously established account context to open only its local workspace when cloud profile checks are unavailable.
- Keep online-only operations blocked; do not weaken authentication or online entitlement checks.
- Add explicit saved-locally versus synced UI states.

### Phase 3 — durable outbox and reconnection
- Add the outbox for a small, explicitly approved set of learner edits.
- Implement idempotent replay and conflict handling using current cloud safeguards.
- Test account switching, interrupted sync, duplicate retries and stale cloud reads.

### Phase 4 — acceptance and controlled rollout
- Test real browser storage and service-worker behaviour on supported desktop and mobile browsers.
- Run authenticated test-account scenarios for active, expired, revoked and switched accounts.
- Test offline use across expiry, device clock rollback, storage quota, cache eviction, app update and reconnect.
- Roll out only after account isolation and sync safety tests pass.

## 6. Acceptance matrix

| Scenario | Expected result |
|---|---|
| Learner downloads a permitted resource online | File is stored locally and only then marked Available offline |
| Learner opens downloaded content with no internet | Content opens from local storage |
| Subscription expires while device is offline | Existing local content and supported local work remain available |
| Learner attempts a new download offline | Blocked; no false offline copy is created |
| Learner edits supported work offline | Saved locally and marked Waiting to sync |
| Device reconnects; subscription is active | Server verifies account; authorised sync and online services resume |
| Device reconnects; subscription is expired | Local content remains; online services and new downloads stay restricted |
| Profile read fails or times out | Do not infer active entitlement or empty cloud data |
| A second learner signs in | No first-learner cache, queue or account metadata is exposed |
| Sync is interrupted or retried | Idempotent replay; no duplicate records or silent overwrite |
| Browser storage is full | Download fails visibly; existing files and work are preserved |
| Device clock is changed while offline | No online entitlement is granted from the local clock |

## 7. Release gate

Offline-first support is not complete until the acceptance matrix passes with controlled authenticated test accounts on real supported browsers. A service-worker shell smoke test or static source assertion alone is not sufficient evidence.

**Current status:** the offline entitlement snapshot, account-partitioned resource caching, reading cache/progress recovery, queued offline work, reconnect retry safeguards, subscription continuity, PDF worker/buffer safeguards and stale lazy-chunk recovery are implemented on the feature branch. Production build, full regression tests and targeted Google integration tests have passed on the integrated branch checkpoint. The latest Chromium/PWA browser run and physical-device acceptance remain release gates. The physical-device checklist is maintained in `docs/offline-device-acceptance-checklist.md`.
