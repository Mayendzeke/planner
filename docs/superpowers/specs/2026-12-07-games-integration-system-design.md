# Study Space Games Integration System — Design

**Status:** Proposed for implementation; owner approved the hybrid direction and practice-first availability.
**Date:** 2026-12-07
**Scope:** Student app (`Mayendzeke/planner`) and Monitor/backend (`Mayendzeke/studyspace-monitor`).
**Release boundary:** Feature branches only. No merge, deployment, production data mutation, or live feature-flag change without explicit owner approval.

## 1. Intent

Make all 14 supplied games immediately discoverable and playable in the Student app as practice experiences, including while educational content is awaiting educator review. Preserve the existing secure server-verified challenge system. A game being playable in practice is not evidence that its content is approved for verified scoring.

## 2. Goals

- Integrate all 14 supplied games into the existing React/TypeScript/Vite Student app.
- Preserve the existing Study Space shell, navigation, auth, planner, assessments, offline-first behaviour, and visual standard.
- Make practice mode local-first and fully usable without a network.
- Guarantee practice sessions never write XP, badges, levels, streaks, leaderboard points, or verified game-result records.
- Make verified sessions server-issued, learner-owned, time-bounded, rate-limited, idempotent, and server-scored.
- Support educator review and approval before content can enter verified play.
- Expose clear Monitor controls for game availability, content review, daily challenge scheduling, release flags, and operational health.
- Use PostHog only for meaningful, privacy-minimised engagement analytics; keep core gameplay functional when analytics is unavailable.
- Keep dependencies and infrastructure within the no-paid-API constraint.

## 3. Non-goals

- Replacing the existing assessment engine, planner, auth, XP ledger, badge system, or leaderboard.
- Releasing unreviewed content for verified scoring.
- Treating browser-computed scores, durations, answer metadata, local queue records, or PostHog events as authoritative.
- Adding paid APIs, paid AI generation, external game services, or provider branding to student experiences.
- Changing production data, deploying Supabase migrations/Edge Functions, enabling production flags, merging branches, or releasing the feature in this workstream without owner approval.

## 4. Approaches considered

1. **Direct copy of the supplied package:** quickest, but trusts client scores and includes an unsafe legacy queue contract. Rejected.
2. **Hybrid modular integration (selected):** retain game mechanics and local practice; isolate a typed registry and engine; use server-issued challenge sessions and server-side validation for rewards. Best balance of offline play, reuse, security, and incremental rollout.
3. **Entirely server-driven games:** strongest centralisation but harms offline use and adds unnecessary complexity/cost.

## 5. Current system findings and constraints

- Student app is React 18, TypeScript, Vite, Supabase JS, Dexie and PWA.
- Existing scripts include `npm test` (Node test runner), `npm run typecheck`, and `npm run build`.
- The supplied package defines 14 game keys, game components, shared pure game logic, content datasets, hooks, and a legacy Dexie result queue.
- The legacy queue calls `studyspace_submit_game_result` with client-supplied score, duration, and metadata. This is not an acceptable verified-scoring trust boundary and must not be used for XP or authoritative scoring.
- Monitor migrations already define a game catalog, reviewed questions, private answer keys, learner-owned sessions, server-side submission, XP caps, badge evaluation, leaderboard consent, and catalog availability.
- Existing SQL supports several single-answer games and a server-managed letter-guess flow. It does not yet prove support for every game's multi-step mechanics or aggregate scoring. Extend the contract additively; do not weaken or replace existing RPCs.
- Current content seed is intentionally absent; verified availability must remain locked until a reviewed question and private answer key exist.
- Student design must follow `STUDYSPACE_DEVELOPMENT_STANDARD.md`: existing brand tokens, glass design, colorful bespoke game iconography, responsive layouts, both themes, keyboard/touch accessibility, reduced motion.

## 6. Architecture

### 6.1 Student app modules

Create a feature boundary under `src/games/`:

- `registry/`: typed static definitions for all 14 game keys, names, subject, mode capabilities, art/icon tokens, age-band compatibility, and engine component references.
- `engine/`: shared lifecycle and deterministic utilities; no auth, network, storage, XP or UI assumptions.
- `practice/`: local game runner, practice result model, local history, offline content pack and explicit Practice badge.
- `verified/`: Supabase RPC adapter, session lifecycle, challenge transport, submission/reconciliation, and server-result presentation. No client scoring authority.
- `content/`: content pack adapters and versioned local content, separated from private answer keys.
- `ui/`: Games Hub, game detail/launch, mode selection, results, progress and accessibility components.
- `analytics/`: allowlisted PostHog event facade and feature-flag adapter; analytics must fail open for gameplay.

Keep game implementations as isolated components loaded lazily. Do not import a game module into global app startup. The existing app shell owns navigation and feature visibility.

### 6.2 Modes

**Practice mode**
- Always available for all 14 games once the local package is integrated.
- Uses local deterministic game logic and bundled, age-banded public practice content.
- Runs without internet and stores practice-only history in a new Dexie database/version or a carefully isolated table.
- Practice records are never synced to XP endpoints, never replayed as verified submissions, and never converted into verified sessions.
- Results clearly state “Practice — no XP awarded”.
- Offline content updates are downloaded only when available; last known local pack remains usable.

**Verified mode**
- Available only for the 12 scored games with active approved content and private answer keys.
- Digital Charades and Taboo Trivia remain practice/party only unless a future, separately approved server protocol is designed.
- Requires an active authenticated learner and server eligibility checks.
- Server issues a challenge/session with session ID, game key, challenge payload, rules version, content version, expiry and a server nonce/sequence where applicable.
- Client sends answer actions or final answer payloads; server validates the permitted action sequence, timing bounds, attempt limits and answer key.
- Server calculates score, XP eligibility, level and badge changes. Client-reported score is display-only and ignored for authority.
- Submission is idempotent. Duplicate submissions return the original final outcome.
- Offline verified attempts may be saved as untrusted pending intent only if the challenge's server policy explicitly permits delayed submission; they display “Awaiting verification”, award no rewards, and are rejected after expiry. Prefer online-only verified play for real-time/action games.
- Never grant provisional XP while offline or while a submission is pending.

### 6.3 Server contract

Preserve existing RPCs:
- `get_studyspace_game_catalog_with_availability()`
- `start_studyspace_game(text, uuid)`
- `guess_studyspace_game_letter(uuid, text)`
- `submit_studyspace_game(uuid, jsonb, integer)`

Add a versioned session protocol rather than repurposing the insecure legacy client-score RPC:
- `start_studyspace_verified_game(p_game_key, p_client_request_id, p_protocol_version)`
- `record_studyspace_game_action(p_session_id, p_action_index, p_action)` only for games whose mechanics require sequential server validation.
- `submit_studyspace_verified_game(p_session_id, p_final_payload, p_duration_seconds, p_client_request_id)`
- `get_studyspace_game_session_status(p_session_id)` for safe reconciliation.

Exact signatures must be reconciled against deployed migrations before implementation. Existing single-answer and The Rescue paths should be adapted through shared internal validation where safe, not duplicated with weaker rules.

Session records need protocol version, rules/content version, action counter, server-issued challenge seed, server start/expiry timestamps, attempt count, idempotency key, score, completion status, and validation outcome. Store answer keys only in the existing private schema. Exposed tables retain RLS and restrictive grants. All SECURITY DEFINER functions require explicit auth.uid() ownership checks, fixed search_path, explicit grants/revokes, rate limits, and audit events.

Scoring must be deterministic and game-specific. The server derives score from answer/action data and the approved scoring rubric. Duration is bounded by server timestamps; client duration cannot increase score. Enforce daily XP caps and uniqueness in the XP ledger. No generic “client says score=100” acceptance.

### 6.4 Content review and publishing

- Practice packs may contain public educational prompts and answers intended for local practice. Mark them as unverified practice content; never treat them as approved content.
- Verified content lifecycle: draft → in_review → approved / changes_requested / rejected → retired.
- Educator reviewer must have authorised Monitor role; record reviewer, timestamp, content version, review notes, age band, language, source reference and answer-key integrity.
- Publish question and private answer key atomically. Only approved, active, age-appropriate content with a matching private answer key qualifies for verified availability.
- Revoke verified availability immediately when content is retired, withdrawn or its answer key is missing.
- Do not display “Awaiting review” as a reason to hide practice games. Display a separate “Verified play unlocks after educator approval” state.

### 6.5 XP, levels, badges and leaderboards

- Practice: zero XP, zero official score, zero badges, zero streak contribution, zero leaderboard contribution.
- Verified: server transaction writes the XP event once, applies existing daily cap, evaluates existing badge criteria, and returns authoritative totals/level.
- Reuse current XP ledger and badge evaluation; do not create a parallel XP balance.
- Level formula must remain consistent with the existing app/backend implementation and be covered by shared contract tests.
- Leaderboards reuse current opt-in and separate guardian-consent protections. No new student identity fields or default public visibility.

### 6.6 Daily challenges

- Generate one or more daily challenge assignments from a server-controlled date in Africa/Mbabane, a stable seed and approved content version.
- Practice daily challenge is always playable offline from a cached public pack and grants no XP.
- Verified daily challenge is issued online by the server and is one-attempt/idempotent under an explicit policy.
- Do not allow client date or seed to select reward eligibility.
- If no approved content exists for a game/day, show practice challenge and a clear verified-lock explanation rather than a broken or empty card.

### 6.7 Offline and persistence

- Keep the planner's existing Dexie database untouched.
- Use a separate game practice database for local history and cached public content packs; schema migrations must be versioned.
- Never store answer keys for verified content in browser storage.
- Never store access tokens in the game database.
- Practice can start, pause, resume where safe, finish and review results offline.
- Verified sessions require server-issued credentials and enforce expiry; do not queue arbitrary score objects for later reward.
- Reconcile server status after reconnect; a lost response must not duplicate XP.
- Provide explicit states: Offline practice, Online verified, Awaiting server confirmation, Verified result, Expired, Rejected.

### 6.8 Monitor administration

Add/extend Monitor modules for:
- Game registry: enable/disable, practice availability, verified eligibility, category, display order and feature flag key.
- Content review: queue, preview, approve, request changes, reject, retire; answer-key entry/edit in restricted server path only.
- Daily challenge: date, game, approved content reference, publish window, status and preview.
- Release controls: per-game and per-mode feature flags, percentage rollout, cohort/learner targeting, kill switch and audit trail.
- Operational health: session starts/completions, validation failures, expired sessions, XP awards, RPC latency/error rates, content coverage and sync queue health.
- Access: founder/admin and authorised educator roles only; least privilege and audit every approval or release action.

### 6.9 PostHog and feature flags

Use PostHog only if an existing free/self-hosted or otherwise no-cost project is already configured. Do not create paid usage or add a paid dependency. If credentials/configuration are absent, provide a no-op analytics adapter and leave analytics disabled until owner configures an eligible free setup.

Allowlisted events: `games_hub_viewed`, `game_opened`, `game_mode_selected`, `practice_started`, `practice_completed`, `verified_session_started`, `verified_session_completed`, `verified_session_rejected`, `game_abandoned`, `daily_challenge_opened`, `content_review_state_seen`.

Properties are limited to game key, mode, subject, age band, content version, outcome category, duration bucket, app version and feature flag variant. Never send student name, email, Student ID, DOB, answer text, question text, answer key, raw metadata, free-form user input, guardian details, or session tokens. For minors, apply the platform's consent and privacy policy; default analytics off unless the lawful basis and required consent are confirmed. Analytics must never gate gameplay or rewards.

Feature flags: global games hub, per-game practice, per-game verified, daily challenges, leaderboard entry point and analytics. Use local safe defaults; all verified flags default OFF until backend contract and content readiness are verified. A feature flag is not an authorisation boundary; server-side eligibility remains mandatory.

## 7. Game registry

| Key | Display name | Practice | Verified |
|---|---|---:|---:|
| target24 | Target 24 | Yes | Yes, approved content |
| mental-math | Mental Math Sprint | Yes | Yes, approved content |
| sequence-runner | Number Sequence Runner | Yes | Yes, approved content |
| grid-match | Grid Match | Yes | Yes, approved content |
| the-rescue | The Rescue | Yes | Yes, server-managed letter actions |
| word-snap | Word Snap | Yes | Yes, approved content |
| context-clues | Context Clues | Yes | Yes, approved content |
| spelling-bee | Spelling Bee | Yes | Yes, approved content |
| time-anchor | Time Anchor | Yes | Yes, approved content |
| who-am-i | Who Am I? | Yes | Yes, approved content |
| memory-match | Memory Match | Yes | Yes, approved content |
| science-sorter | Science Sorter | Yes | Yes, approved content |
| charades | Digital Charades | Yes | No |
| taboo | Taboo Trivia | Yes | No |

Practice availability is independent of educator approval. Verified availability is computed from backend state, never inferred from the client registry alone.

## 8. Student experience

- Games Hub with distinctive Study Space game art, category/subject filters, search, progress summary and daily challenge.
- Each game tile shows title, short learning goal, subject, age band, mode availability and clear review status.
- Launch flow asks Practice or Verified only when verified mode is actually available.
- When review is pending, the game remains fully playable in Practice and has a non-blocking verified lock explanation.
- Practice results use a visually distinct practice treatment and explicitly show zero XP.
- Verified results show server-confirmed score, XP, level progress and newly awarded badges only after RPC confirmation.
- Mobile-first layout, touch targets, keyboard support, reduced motion, screen-reader labels, light/dark theme and graceful offline status.
- Preserve existing Student shell, navigation, planner, assessments, authentication, subscriptions, settings and all unrelated features.

## 9. Testing and release gates

- Pure engine unit tests for deterministic generation, scoring edge cases, timer behaviour and game-specific rules.
- Registry completeness test: exactly 14 unique keys, all components resolve, and practice is enabled for every key.
- Security contract tests: practice cannot call reward RPCs; client score is ignored; user cannot submit another learner's session; unapproved/missing-key/retired/age-ineligible content cannot start verified sessions; duplicate submissions do not duplicate XP; expired sessions cannot earn rewards; rate limits and daily caps hold.
- Offline tests: all 14 practice games launch and finish with network disabled; local history persists; reconnect does not convert practice records into verified attempts.
- Integration tests for session start/action/submit/status reconciliation and existing single-answer/The Rescue compatibility.
- Content tests: approval and private answer key publication are atomic and versioned.
- UI regression: desktop/tablet/mobile and light/dark; existing app navigation, auth, assessment and planner flows remain intact.
- Run `npm test`, `npm run typecheck`, `npm run build` and relevant Monitor tests.
- Security review of grants, RLS, private schema, RPC ownership, search_path, idempotency, PII analytics and feature-flag defaults.
- No merge/deploy/production data changes without explicit owner approval.

## 10. Decisions left to implementation

The implementer may choose component boundaries, test fixtures and visual details consistent with the existing Study Space design system. Any change to reward policy, age/guardian protections, privacy, existing RPC semantics, paid service usage or release boundary requires owner approval.
