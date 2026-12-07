# Games Integration System — Implementation Plan

**Branch:** `feature/phase-games-integration-system`
**Date:** 2026-12-07
**Spec:** `docs/superpowers/specs/2026-12-07-games-integration-system-design.md`
**Execution:** TDD, small commits, feature branches only.

## Task 1 — Establish baseline and inventory
1. Read Student app routes, navigation, theme tokens, icon system, Dexie schema, Supabase client, gamification hooks and tests.
2. Read every supplied game source file and map each game component, content dependency, scoring rule and UI dependency.
3. Inspect all relevant Monitor migrations/RPCs, Edge Functions, educator review flow and existing PostHog configuration.
4. Run `npm test`, `npm run typecheck`, `npm run build` and record baseline.
5. Add a game source inventory and trust-boundary checklist. Do not copy the legacy queue into production paths.

## Task 2 — Typed registry and engine contracts (Student)
1. Add failing tests for exact 14-game registry completeness, unique keys, required metadata, practice support and scored/local-only distinctions.
2. Implement registry types and entries matching the source package keys.
3. Add engine lifecycle interfaces, deterministic seed helpers and result types with separate `PracticeResult` and `VerifiedResult` types.
4. Ensure practice result type has no XP/award fields and no API for reward mutation.
5. Verify tests fail before implementation and pass after; run typecheck.

## Task 3 — Integrate game mechanics as isolated modules
1. Port pure game logic and content types; remove DOM/network/auth concerns from engine modules.
2. Add one game component at a time, lazy-loaded by registry.
3. Write unit tests for each game rule and component launch contract before implementation.
4. Add accessible keyboard/touch controls, timers, reduced-motion handling and per-game branded icon/art tokens.
5. Ensure Digital Charades and Taboo Trivia remain local party games.
6. Confirm all 14 launch and complete in offline practice mode.

## Task 4 — Practice storage and offline experience
1. Add tests proving practice completion never invokes Supabase reward/session RPCs or writes XP.
2. Add isolated Dexie practice database and versioned public content-pack cache.
3. Implement practice history, pause/resume where safe, result review and offline indicators.
4. Remove/retire the legacy client-score queue from all live verified pathways; do not delete historical schema or production data.
5. Test offline launch/completion/reload/reconnect for all games.

## Task 5 — Supabase verified protocol (Monitor/backend)
1. Write SQL contract tests for ownership, approval, answer-key privacy, expiry, rate limiting, idempotency and XP cap.
2. Reconcile deployed migration history and existing function signatures before changing SQL.
3. Add additive migration(s) for protocol version, rules/content versions, server-issued challenge data, action sequence and idempotency records.
4. Add server-side start/action/submit/status RPCs with fixed search_path, explicit auth.uid() ownership, restrictive grants, private answer-key lookup and audit events.
5. Implement game-specific deterministic validation for all 12 scored games; do not accept client aggregate score as truth.
6. Keep existing RPCs backward compatible and test The Rescue letter actions and single-answer compatibility.
7. Verify with local/test database and Supabase advisors; never apply to production.

## Task 6 — Educator content lifecycle
1. Add tests for draft → in_review → approved/changes_requested/rejected/retired transitions.
2. Ensure approval and private answer-key publication are atomic and versioned.
3. Add Monitor educator queue, preview, review notes, age/language/source metadata and approval audit.
4. Add availability tests proving pending content remains practice-playable but cannot start verified sessions.
5. Verify retired/unapproved/missing-key content is immediately excluded from verified catalog.

## Task 7 — XP, levels, badges, daily challenge and leaderboard
1. Add tests that only accepted verified submissions can create XP events.
2. Reuse existing XP ledger, daily caps, level calculation, badge evaluator and leaderboard privacy/consent functions.
3. Add a server-date daily challenge assignment with stable seed and approved content reference.
4. Ensure practice daily challenge contributes no XP and verified attempts are idempotent.
5. Add UI states for server-confirmed rewards, no reward, pending, rejected and expired.

## Task 8 — Student Games Hub and mode UX
1. Add route/navigation tests and preserve existing shell.
2. Build Games Hub, categories, game detail, mode chooser, practice results and verified results.
3. Display pending educator review as a verified-mode lock, not a practice blocker.
4. Apply Study Space brand system, distinctive game-specific iconography, responsive layout, both themes and accessibility.
5. Verify desktop/tablet/mobile and light/dark.

## Task 9 — PostHog and feature flags
1. Add tests for event allowlist and forbidden PII fields.
2. Add no-op analytics adapter and opt-in PostHog adapter using existing configuration only.
3. Add flag adapter with local defaults; practice can roll out independently; all verified flags default OFF.
4. Ensure feature flags never bypass server eligibility and analytics outages never affect gameplay.
5. Confirm no paid service or paid API is introduced.

## Task 10 — Monitor administration and operations
1. Add tests for role-gated game registry, review, daily challenge and release controls.
2. Implement Monitor game catalog and per-game availability controls.
3. Implement content approval and answer-key restricted workflows.
4. Add release flags/kill switch with audit log and safe defaults.
5. Add operational dashboards for session starts/completions, validation errors, expiries, XP awards and content coverage.

## Task 11 — End-to-end security and regression verification
1. Run Student tests, typecheck and production build.
2. Run Monitor tests/build and SQL lint/advisors where available.
3. Run security tests for client-score tampering, session ownership, duplicate submissions, expired sessions, unapproved content and daily XP caps.
4. Run offline tests for all 14 games.
5. Run regression checks for auth, subscription gating, planner, assessments, settings, navigation and PWA.
6. Review analytics payloads for PII and feature flags for safe defaults.
7. Produce a pull request with exact test evidence, screenshots, changed contracts and limitations.
8. Stop before merge/deploy/production data changes and request owner approval.
