# Google identity integration rollout

## Implemented in this development branch

- Monitor offers Google OAuth sign-in alongside the existing administrator email/password sign-in.
- Monitor account settings lets the currently authenticated administrator link a Google identity to the existing Supabase user.
- The existing Monitor authorization check remains authoritative: the Supabase user must have an active `admin` profile.
- Mandatory Supabase TOTP MFA remains required after either sign-in method.
- Student account security lets an authenticated learner link a Google identity to the existing Supabase user.
- Student access offers Google sign-in for an already-linked identity. A Google-created profile without an existing StudySpace Student ID is denied learner workspace access; it is not silently treated as an enrolled learner.
- Existing Student ID/password authentication and enrolment are unchanged.

## Supabase configuration required (manual, not performed by this branch)

1. Reuse the existing Study Space Google Cloud project already used for Study Space AI services.
2. Open Google Auth Platform → Branding. Set the app name to **Study Space**, add the support email and the privacy-policy URL `https://mayendzeke.github.io/studyspace-website/privacy.html`.
3. Open Google Auth Platform → Audience. Select **External** and keep the app in **Testing** while validating. Add the test accounts that will run the first end-to-end checks.
4. Open Google Auth Platform → Data Access. Request only `openid`, `email` and `profile`. Do not request Drive, Gmail, Calendar, Contacts, Docs or Sheets scopes for basic sign-in.
5. Open Google Auth Platform → Clients → Create client → **Web application**. Name it **Study Space Web**.
6. Add `https://mayendzeke.github.io` under **Authorized JavaScript origins** (origin only; no path or trailing slash).
7. Add exactly `https://tibcoottzstnqkfpwabk.supabase.co/auth/v1/callback` under **Authorized redirect URIs**.
8. Create the client and copy the **Client ID** and **Client Secret**. Store them securely; never commit them to GitHub, place them in Vite variables, or send the secret in chat.
9. In Supabase Dashboard → Authentication → URL Configuration, set Site URL to `https://mayendzeke.github.io/planner/` and add these redirect URLs:
   - `https://mayendzeke.github.io/planner/`
   - `https://mayendzeke.github.io/studyspace-monitor/`
   - Exact localhost URLs only while local development is in use.
10. In Supabase Dashboard → Authentication → Providers → Google, enable Google, paste the Client ID and Client Secret, then save.
11. Keep `VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED` false until provider configuration is saved and end-to-end tests pass. Then enable it as a GitHub Actions repository variable in both app repositories.
12. Never place the Client Secret in frontend code or GitHub Actions variables. Keep it only in Supabase's Google provider configuration.
13. Google Drive, Docs, Sheets and Calendar access remains separate and disabled until a learner or administrator explicitly opts into a separately disclosed integration.

## Deployment state and remaining activation steps

The registration function is deployed to production as version 3. It grants the agreed seven-day trial only to an adult learner whose registration is successfully completed; under-18 learners remain pending and do not start a trial until a guardian workflow approves them.

- The Student App includes the Google-first registration completion screen and the `complete-google-student-registration` Edge Function. Supabase currently reports that function as **ACTIVE, version 3**. Its deployed `index.ts` was checked against the current `main` branch source and matches exactly. JWT gateway verification is disabled for this function because the handler explicitly validates the supplied Bearer token with Supabase Auth before accepting a request; do not remove that application-level validation.
- The function validates the Google identity and confirmed email, enforces the minimum age of 9, collects legal/preferred name, sex and country, applies adult Terms v9 or the existing under-18 guardian-verification gate, checks enrolment capacity, generates a Student ID and reuses the existing seven-day trial transaction.
- Google sign-in, account linking and Google-first enrolment remain feature-gated. They must stay hidden until the Google provider is configured in Supabase and `VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED=true` is set as a GitHub Actions repository variable for the relevant app. The CI checks validate source, tests and builds; they do not prove that the external Google OAuth client is configured correctly.
- After enabling the provider and feature flag, complete live adult and under-18 Google registration tests, verify the guardian lock and seven-day trial, and verify existing Student ID sign-in plus Monitor administrator MFA.
- Google Drive backup, Docs, Sheets and Calendar data access are not enabled or implemented as a production integration. They require separate least-privilege consent, encrypted token lifecycle handling, storage ownership rules, retention controls and backup/restore tests; do not treat OAuth sign-in as Drive integration.
- The repository workflows do not configure Google Cloud OAuth credentials or change the Supabase Google provider settings. Keep the Client Secret only in the Supabase provider configuration.

## Production acceptance checks

- Existing email/password sign-in still works.
- A previously linked Google identity resolves to the same Supabase user ID and existing StudySpace profile.
- An unlinked Google account cannot enter Monitor or a learner workspace without the correct existing role/profile.
- Monitor administrator role and TOTP MFA checks pass after Google OAuth.
- Learner account status, guardian verification, Student ID and subscription/trial records remain unchanged.
- Disconnect/revocation and OAuth error cases are handled without deleting the StudySpace account.


## Student login invitation and feature flag

The Student App shows the post-login Google-linking invitation only when the Google provider and manual identity linking are configured. After configuring Google in Supabase, add the GitHub Actions repository variable `VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED=true` to the `Mayendzeke/planner` repository. The deployment workflow passes this variable to the Vite build. It defaults to `false`, so the prompt and Google controls remain hidden until the administrator enables the integration. Existing Student ID sign-in remains available either way.

The invitation is scheduled after the student workspace is hydrated and the initial splash/entry sequence has completed. It is shown only for an authenticated learner who has not linked Google, and it can be dismissed with **Maybe later**. The persistent connection control remains in Settings → Account security.


## Google-first student registration

- The enrolment screen offers **Sign up with Google** only when the Google feature flag is enabled.
- A new Google Auth profile is created in the existing pending state. It cannot enter the learner workspace.
- The app routes pending Google-created learner profiles to `GoogleRegistrationPage`, which collects full legal name, preferred name, date of birth, sex and country, while showing the Google-verified email.
- Adult learners must read and accept the current Terms v9 in their own full legal name. Learners aged 9–17 remain locked in `pending_guardian_verification` until the existing guardian workflow approves them. Under-9 registrations are rejected.
- The new Edge Function verifies the Bearer JWT with Supabase Auth, verifies that the identity is Google and the email is confirmed, rate-limits attempts, checks capacity and calls the existing `complete_public_studyspace_enrolment` transaction. It does not create a password or grant admin privileges.
- After an adult learner is activated, the existing StudySpace academic-profile setup collects preferred learning context, education level, grade, curriculum/qualification and subjects.
- The Edge Function is deployed as Supabase version 3 with JWT gateway verification disabled because it explicitly verifies the user JWT itself using `auth.getUser(token)`. Keep that handler-level verification in place.
- The function defaults to the production origin `https://mayendzeke.github.io` and uses the Supabase service-role key as its private rate-limit pepper when `AUTH_RATE_LIMIT_PEPPER` is not set. Optional overrides belong only in Supabase Edge Function secrets; never commit them.
- After Google provider configuration and feature-flag activation, test a new Google registration for an adult and a learner under 18. Verify that adult Terms v9 acceptance and the guardian-verification lock are enforced, and that the trial is exactly 168 hours.
