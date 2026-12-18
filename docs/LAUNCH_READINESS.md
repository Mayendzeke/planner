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
- Do not show manuscripts until they meet the Monitor database publication gate: at least 10 chapters, 3,000 words per chapter and 30,000 words overall, plus the existing comprehension, editorial and siSwati language-review gates.
## Offline-first release gate

### Released to production — 18 December 2026
- Offline-first Student implementation merged to `main` in commit `c96f1e3965cb0110a7322521fa4554fd94487931` and deployed to GitHub Pages.
- PDF production rendering repair merged in commit `1d9abe7080f44d1b825b602e287c238f481c71ba` and deployed to GitHub Pages.
- The app uses a server-verified, account-scoped offline entitlement snapshot. A failed server check is never treated as a new entitlement.
- Previously downloaded books and teacher-assigned resources remain available offline, including when subscription expiry occurs while disconnected. New downloads and server-only services remain restricted after server-confirmed expiry.
- Supported offline learning work is queued for safe reconnect reconciliation. Cloud scoring, payments, PIN redemption and other server-authoritative operations remain online-only.
- PDF.js production worker resolution and source-buffer preservation are covered by regression tests. Per-learner PDF reading position and document work are persisted locally.
- Stale lazy-loaded chunks use a single guarded service-worker refresh/reload recovery attempt.

### Automated verification — passed
- Production build and type-check passed.
- Full repository regression suite passed.
- Targeted Google registration/integration regression suite passed.
- Chromium production browser smoke passed.
- PWA installation, service-worker control and actual offline app-shell reload passed on the latest deployed main commit.
- The PDF worker/buffer regression test passed, and the PDF release build and deployment succeeded.

### Required post-release physical-device acceptance
- Run the checklist in `docs/offline-device-acceptance-checklist.md` on a real Android device and desktop browser. Run iOS checks before claiming iOS offline readiness.
- Verify first-time activation, offline reopen, downloaded PDF/book/resource viewing, subscription expiry/renewal, account switching, reconnect sync and local cache removal.
- Record device model, OS/browser version, test account identifier (never password), commit, date and Pass/Fail/Blocked results.
- Do not mark offline readiness fully accepted until these checks pass and no learner-data crossover, lost work, duplicate reward or unrecoverable sync failure is observed. If a real-device check fails, pause further rollout and fix or roll back the affected behaviour.

