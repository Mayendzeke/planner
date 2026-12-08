# Student App Expansion Contract

This branch begins Phase 1 of the Study Space expansion. The full cross-app specification and confirmed annual award rules are maintained in the Monitor repository at `docs/development/STUDY_SPACE_EXPANSION_BUILD_PLAN.md`.

## Phase 1 student deliverables
- A native-feeling in-app reading library and reader, integrated into existing navigation and design patterns.
- Catalogue discovery by genre and reading level, with server-enforced eligibility; primary learners see only works approved for their education level.
- Reader supports chapters, saved progress, bookmarks, accessible text sizing and offline downloads using the existing Dexie/PWA architecture.
- Manuscripts are persisted and versioned. The app must not trigger manuscript generation while a learner opens a story.
- All 100 planned works (50 long novels, 20 short novels, 30 primary stories) must be approved and published before claiming the inventory is complete.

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
