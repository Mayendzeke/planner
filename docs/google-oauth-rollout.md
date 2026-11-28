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

1. In Supabase Dashboard → Authentication → Providers, enable Google.
2. Create a Google OAuth client in Google Cloud Console.
3. Set the Google authorised redirect URI to:
   `https://tibcoottzstnqkfpwabk.supabase.co/auth/v1/callback`
4. Add these Supabase Site URL / redirect allow-list entries:
   - `https://mayendzeke.github.io/planner/`
   - `https://mayendzeke.github.io/studyspace-monitor/`
   - The exact local development origins used by the maintainers, if required.
5. Enter the Google client ID and client secret only in Supabase Dashboard. Never commit either value to the repository or expose them as Vite variables.
6. Start with OpenID Connect identity scopes only (`openid email profile`). Drive and Calendar scopes must be requested separately, only when the student/admin enables those features.

## Explicitly not enabled by this change

- Google-first learner registration now has a dedicated completion screen and a new `complete-google-student-registration` Edge Function source. It verifies the signed-in Google identity and confirmed email, validates date of birth (9+), collects legal/preferred name, sex and country, applies adult Terms v9 or the existing under-18 guardian-verification gate, checks enrolment capacity, generates a Student ID and reuses the existing 168-hour trial transaction. The function source is in the repository but has not been deployed to Supabase.
- Google Drive backup, Docs, Sheets and Calendar data access are not enabled yet. These need separate least-privilege consent, token lifecycle handling, storage ownership rules and backup/restore tests.
- No Supabase provider settings, production secrets, database schema, Edge Functions or production deployment are changed by this frontend branch.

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
- The new Edge Function must be deployed with JWT verification disabled only because it explicitly verifies the user JWT itself using `auth.getUser(token)`. Do not deploy it until the CI and production review gates pass.
