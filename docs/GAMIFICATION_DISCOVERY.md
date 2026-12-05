# Gamification Phase 1 — Discovery Report

> Historical pre-implementation snapshot from 2026-12-05. The findings below describe the repository before the Phase 1 work in PR #88; use `GAMIFICATION_PHASE1_IMPLEMENTATION.md` and the current PR for implementation status.

Date: 2026-12-05
Branch: `feature/phase1-gamification`
Base: `main`

## Scope and method

Read the repository development standard and pull-request template, inspected the recursive `main` tree, package scripts, Student navigation, the existing XP-related components, the Dexie database and offline sync modules. The shared Supabase migrations are maintained in `Mayendzeke/studyspace-monitor`; this repository also contains a limited set of historical/feature-specific migrations.

## Existing implementation

- The Student app already includes `StudentProfileEngagementCard`, `DailyXpRewardToast`, `StudentProgressPage`, `TodaySession`, `StudentNotificationCenter`, and `ConnectionStatus`.
- `StudentProfileEngagementCard` reads `get_studyspace_gamification_summary()`; `DailyXpRewardToast` calls `claim_studyspace_daily_login_reward()`. Progress currently includes XP history, activity, assessment and referral information.
- Navigation already has Progress and Rewards & referrals entries, but no Games, My Level and Badges, or Leaderboard page was found in the inspected navigation.
- Dexie is currently at version 7. Its account-specific database model is already established in `src/data/db.ts`; cloud reconciliation is implemented in `src/lib/cloudSync.ts`. No game-results queue or gamification cache was found in the inspected stores/sync code.
- `ConnectionStatus` reports browser online/offline transitions; it does not itself implement a durable retry queue.
- Both repositories use `npm run typecheck`, `npm test` (`node --test scripts/*.test.mjs`) and `npm run build`.

## Design and process constraints

The repository standard requires reuse of Study Space design tokens/components, the existing Student glass treatment, light/dark theme checks, keyboard and touch accessibility, reduced-motion support, and viewport verification. The existing PR template requires explicit verification and deployment status. These requirements align with the brief.

## Important existing level formula

The current backend summary computes:

`level = floor(sqrt(max(total_xp, 0) / 100)) + 1`

Therefore the cumulative XP threshold for level L is `100 * (L - 1)^2` (0, 100, 400, 900, ...). Existing level titles are Explorer, Apprentice, Scholar, Achiever, Master and Legend. The current summary also returns XP within the level and the size of the current level interval. The brief explicitly says to preserve an existing formula, so the implementation must retain this formula and version it rather than replace it with the proposed triangular formula.

## Findings to carry into implementation

- The Student UI is a consumer of backend XP RPCs; it does not define a separate authoritative XP ledger.
- Games must extend the existing XP event-type constraint and ledger, not introduce a second XP balance.
- Existing app navigation and profile/progress surfaces should be extended, not duplicated.
- Offline game results require a new additive Dexie version and an owner-scoped queue; the current cloud-sync collections do not cover game results.
- No existing game hub, game catalogue, badge-award system, or learner leaderboard UI was found in the inspected Student source tree.

## Verification boundary

This is source discovery only. No local install, typecheck, tests, build, browser viewport inspection, Supabase connection, migration application, deployment, merge, or production database write has been performed. Those checks must be reported only after they are actually run.

## Safety boundary

This branch is based on `main`. No production branch, deployment configuration, or production database has been changed.
