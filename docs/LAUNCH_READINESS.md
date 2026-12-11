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