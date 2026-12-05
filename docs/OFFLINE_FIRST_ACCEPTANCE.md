# Study Space Student offline-first acceptance standard

Offline use is a supported learning mode, not a degraded error screen.

## Learner experience

After a successful online sign-in and account check, a learner can reopen the installed/PWA app while disconnected and use the local workspace for up to seven days since the last successful access verification, provided the locally cached subscription/trial expiry has not passed. The seven-day window is an offline convenience grace period, not an extension of a subscription or trial. The app must stop offline access when the recorded expiry is reached or the verification cache becomes stale.

Offline mode must:
- open the cached app shell and previously loaded app routes/chunks;
- restore the same learner's local profile and account-scoped IndexedDB database;
- allow local planner, subjects, tasks, study sessions, timetable/calendar, notes and previously downloaded personal resources;
- allow all local-only games and every scored game round that was explicitly prepared on the device before disconnection;
- save changes and game submissions locally without losing them on reload;
- show a persistent, clear offline status and distinguish saved, queued, synced and server-verified states;
- automatically retry eligible cloud synchronisation when connectivity returns and on the next app launch.

Before going offline, learners should open the app while connected, let the workspace sync, download any resources they need, and use Games → Prepare offline rounds. Offline content cannot include items that have never been downloaded.

## Game and XP integrity

- Local-only games work without a connection and never claim server-verified scores or award XP.
- Scored games use server-issued, learner-owned challenge sessions prepared while online. The challenge payload may be cached; answer keys and scoring logic must not be.
- Offline submissions are stored in the learner's own IndexedDB database and synchronised when online.
- The server remains the sole authority for correctness, score, XP, badge and leaderboard changes.
- Replayed submissions must be idempotent. A queued submission is never displayed as XP-awarded until the server confirms it.
- An expired server challenge cannot be scored. The app must retain the learner's work and explain the limitation; it must not fabricate a score or silently discard the answer.
- Online-only games and live services must be labelled clearly and must not block other offline activities.

## Security and account boundaries

- Offline access is available only to a previously verified learner with a cached active account, current terms acceptance and an unexpired subscription/trial.
- Never create an offline session for an unknown, pending, unlinked or previously locked account.
- Cached access is account-scoped. Switching accounts must switch IndexedDB databases and never reveal another learner's cached content.
- The cached entitlement is a short-lived UX grace record, not a server credential. Offline actions remain local; all sensitive writes and entitlement checks are revalidated by the server on reconnection.
- If the device has no recent verified record, show a reconnect prompt rather than bypassing registration, age, consent or subscription gates.
- Cloud sync failures must not roll back local edits.

## PWA and resilience tests

Release tests must cover:
1. First online visit, service-worker registration/activation, and offline reload of the app shell.
2. Offline authenticated reopen using a valid cached learner access snapshot.
3. Refusal when the cached snapshot is missing, stale, malformed, for another learner, on an old terms version, or past subscription/trial expiry.
4. Local CRUD for planner, subjects, tasks, sessions, events and personal resources while offline.
5. Offline local-only game play.
6. Preparation, offline play, durable queueing, reconnect sync and idempotent server confirmation for scored games.
7. Reload/browser restart while offline without losing queued work.
8. Reconnection while the app is open and a later launch after reconnection both trigger sync.
9. Account switching on a shared device never crosses local data.
10. Responsive/mobile interaction, reduced motion, and accessible status announcements.

## Known boundaries

Live MIΛ responses, live leaderboard data, new server-issued challenges, Google OAuth, subscription payments, account/profile changes requiring server validation, and new cloud downloads require connectivity. Cached materials and locally available learning tools remain usable. Offline access does not award XP locally or extend paid access.
