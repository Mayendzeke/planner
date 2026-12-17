# Study Space Student launch-readiness register

This is an engineering release checklist, not a legal policy.

## Implemented in this branch
- Reading pages use a dedicated warm-paper canvas (#F4F0EC) and dark navy ink (#0A1931) independently of the app theme.
- Reader typography uses a constrained measure, generous line-height, mobile sizing, visible focus states and reduced-motion support.
- The navigation puts learning destinations before the profile card and uses a clear X/right-arrow collapse pattern.
- Guardian confirmation copy consistently states that the 7-day (168-hour) trial begins only after administrator approval.
- Privacy/storage choices are explained honestly. Optional analytics/marketing providers are not currently enabled; recording a preference does not activate a provider.

## Required manual release checks
- Test the Reading Library in both Student app themes on small Android, iPhone and desktop widths.
- Check font scaling, browser zoom, keyboard-only navigation, TalkBack and VoiceOver.
- Confirm long chapter text, paragraph spacing, glossary, comprehension questions and chapter navigation remain readable.
- Test guardian consent submission, admin review and the trial start timestamp end to end.
- Verify privacy requests are handled manually and never imply that submitting a request automatically deletes data.
- Verify no optional tracking scripts load without a separately implemented consent gate.
- Confirm the existing Terms version and backend terms enforcement remain aligned; do not change the terms version without a coordinated Monitor/database/Edge Function release.

## Content quality
- Do not show manuscripts until they meet the Monitor database publication gate: at least 10 chapters, 1,000 words per chapter and 12,500 words overall, plus existing comprehension and language-review gates.

## Offline entitlement and download-restoration acceptance gate

The following behaviour is an approved product requirement, but it is not yet demonstrated by the current implementation. Do not describe the Student app as fully offline-ready until these checks pass.

### Current implementation findings (17 December 2026)
- The account access check reads the learner profile from Supabase. If that check fails or times out, the app sets access to locked and suppresses cloud sync.
- Personal learner resources are stored as Blobs in the account-scoped IndexedDB database and can be opened from the local library.
- Teacher-assigned resources are listed from cloud records and fetched from Supabase Storage when the learner opens, previews, studies with MIΛ, or downloads them. The preview/download path does not persist a separate offline copy in the personal IndexedDB library.
- The existing PWA smoke test verifies the cached app shell and Student entry form offline. It does not authenticate a learner, restore a cached entitlement, open downloaded learning content, or exercise expiry/reconnection behaviour.

### Required acceptance behaviour
1. A learner who previously authenticated on the device can enter a clearly identified offline workspace using only a previously verified, account-scoped entitlement snapshot. An unavailable server must never be interpreted as a new or active subscription.
2. Materials already downloaded to that learner's device remain readable offline, including after the subscription expiry time passes while the device is disconnected.
3. Offline planner edits and supported learning work remain local and are queued for later synchronisation. They must not be reported as cloud-saved until the server confirms synchronisation.
4. Offline mode must not permit new cloud downloads, payment activation, access-PIN redemption, MIΛ cloud requests, or other online-only services.
5. On reconnection, the app must revalidate the current account and subscription with the server before restoring online services. If the plan has expired, online-only services and new downloads remain restricted, while the local offline materials and queued work are preserved.
6. A failed profile or progress read must not be treated as an empty record, and queued work must not overwrite newer cloud data without the existing reconciliation safeguards.
7. Account-scoped offline data must remain isolated when a device changes signed-in learner. No cached entitlement or downloaded file may be reused for a different account.

### Security and implementation boundary
- Do not trust a client-editable expiry date as proof of entitlement. The offline entitlement mechanism must be designed around a server-verified snapshot and must fail closed for online services.
- Keep Google sign-in, password/session handling, account provisioning, subscription activation, PIN redemption, server-side payment verification and database permissions unchanged unless a separately reviewed implementation explicitly requires a coordinated change.
- Do not clear local files or queued work merely because a subscription expires or a server check fails.
- Validate the entitlement design against device-clock rollback, stale snapshots, account switching, revoked accounts, expired subscriptions and interrupted synchronisation before release.

### Release status
**Not yet accepted.** The current code does not meet the offline workspace requirement because the access gate locks the workspace when the profile check is unavailable. Teacher-assigned materials also need an explicit account-scoped offline download/cache path. The PWA shell smoke test alone is insufficient evidence.
