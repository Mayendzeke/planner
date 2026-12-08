# Student App Expansion Contract

This branch begins Phase 1 of the Study Space expansion. The full cross-app specification and confirmed annual award rules are maintained in the Monitor repository at `docs/development/STUDY_SPACE_EXPANSION_BUILD_PLAN.md`.

## Current draft-branch status — not deployed

The Student implementation now includes:
- Reading Library discovery and reader with chapter navigation, text sizing, bookmarks, reading progress and account-separated IndexedDB offline caching.
- Live tutor-session focus mode driven by the authoritative live session state; scheduled sessions do not lock the entertainment areas.
- Local referral QR generation and in-app camera scanning, with manual code entry fallback.
- Annual school award shelf on the student profile, with rank/year/benefit display, account-bound QR issue and direct redemption.
- People You May Know profile image, institution, XP and award badges, gated by an explicit public-profile opt-in that is off by default.

These features depend on the matching Monitor PR #93 migrations for the reading library, annual awards and privacy controls. The PRs remain drafts; nothing in this branch has been deployed or applied to production.

The 110 manuscripts are not yet authored, reviewed or published. The 14 local-practice games remain non-rewarding; scored play stays disabled until the server validation/content requirements are satisfied. Android APK and Windows EXE packaging is still outstanding.

## Phase 1 student deliverables
- A native-feeling in-app reading library and reader, integrated into existing navigation and design patterns.
- Catalogue discovery by genre, language and reading level, with server-enforced eligibility; primary learners see only works approved for their education level.
- Initial inventory target: 110 original works — 50 long English novels, 20 short English novels, 30 English primary stories and 10 additional substantial original siSwati books.
- The siSwati collection must contain ten distinct genres, with each book fully developed into a quality manuscript with chapters, coherent structure, developed characters or teaching narrative, and a satisfying conclusion. It must not be a set of summaries or machine-translated English books.
- Display language and genre clearly, and support siSwati characters and punctuation correctly throughout catalogue, reader, search and offline storage.
- Reader supports chapters, saved progress, bookmarks, accessible text sizing and offline downloads using the existing Dexie/PWA architecture.
- Manuscripts are persisted and versioned. The app must not trigger manuscript generation while a learner opens a story.
- All 110 planned works must be approved and published before claiming the inventory is complete.

## Games and XP policy
- Preserve the existing distinction between local-only practice and verified, server-scored play.
- Local practice and offline-only games award no official XP, badges, streak credit or leaderboard entries.
- Verified game rewards are aggregated per learner. The official game XP contribution equals 50% of that learner's cumulative eligible raw game XP; the server credits only the difference not already settled.
- Keep fractional halves in the cumulative calculation so repeated rounding does not discard earned value. Never combine different learners' XP.
- The browser never calculates or submits official XP. Server transactions and idempotency keys protect settlement.
- Verified play remains disabled for any game mechanic without its own server-side action/answer validation and tamper tests.

## Integration constraints
- Reuse existing Supabase auth and student profile context.
- Do not weaken RLS or expose drafts/unapproved content.
- Do not create a parallel XP, referral, subscription or school identity model.
- Do not interrupt existing learning pages, tutor sessions, offline sync or student account isolation.
- Use existing Study Space glass design tokens, responsive layouts, accessible focus states and reduced-motion support.

## Subsequent student deliverables
- Tutor live-session focus mode driven by authoritative assigned-session status, with explanatory notice and automatic restoration.
- Referral QR display/scanning reusing existing referral RPCs and reward ledger.
- Annual award display and single-account QR/code redemption using the Monitor-issued award record.
- APK and Windows EXE builds that retain the PWA as the web experience and pass offline/reconnect/update smoke tests.

## Confirmed annual award schedule
Every 20 December, per-school top five:
1. 6 months access + 50 XP.
2. 3 months access + 50 XP.
3. 1 month access + 50 XP.
4. 50 XP only.
5. 100 XP only.

Awards must be server-issued, account-bound, single-use, idempotent and auditable. UI must not mint or apply rewards locally.
