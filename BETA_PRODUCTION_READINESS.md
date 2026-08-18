# FitPartner Beta/Production Readiness

Use this before giving a build to testers or submitting a production build.

## Backend Required Env

For `NODE_ENV=production`, startup now fails if these are missing or unsafe:

- `DATABASE_URL`
- `JWT_SECRET` with at least 32 characters
- `APP_URL`, either `fitpartner://` or an `https://` URL
- `ALLOWED_ORIGINS`, HTTPS only, no `localhost`, no `*`
- `ADMIN_PANEL_KEY`
- `SUPABASE_URL`, must start with `https://`
- `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_STORAGE_BUCKET`
- `RESEND_API_KEY`
- `EMAIL_FROM`

Recommended but not startup-blocking:

- `SENTRY_DSN`
- `SENTRY_ENVIRONMENT=preview` or `production`
- `EXPO_ACCESS_TOKEN` for authenticated Expo push delivery

## Frontend Required Env

Preview and production builds should have these in EAS environment variables:

- `APP_VARIANT=preview` or `production`
- `EXPO_PUBLIC_API_BASE_URL`, hosted `https://` backend, never localhost
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_EAS_PROJECT_ID`
- `EXPO_PUBLIC_SENTRY_DSN`
- `SENTRY_AUTH_TOKEN`
- `SENTRY_ORG`
- `SENTRY_PROJECT`

Production app startup now fails if required public config is missing or unsafe.
Preview logs config problems so internal builds can still open while setup is being corrected.

## Security Baseline

- Backend `npm audit` should report `0 vulnerabilities`.
- Frontend currently has remaining moderate Expo SDK/tooling audit items that require a major Expo upgrade. Do not run `npm audit fix --force` during beta stabilization without making Expo 56 its own task.
- Refresh tokens are stored in SecureStore on device and hashed in the database.
- Login/register/refresh/password recovery have rate limits.
- Admin panel requires `ADMIN_PANEL_KEY`.
- Debug routes are disabled when `NODE_ENV=production`.

## Legal and Trust Baseline

Verify the in-app legal documents before public beta. The app now has reachable
screens for Privacy Policy, Imprint, and Terms from login, signup, and settings,
and the current copy is a FitPartner-specific beta draft based on the public
Aurillia imprint/privacy details.

- Add the real provider details required for the German imprint: legal name,
  postal address, email, representative/company details, registry/VAT details
  where applicable, and any required supervisory authority details.
- Add a GDPR privacy notice covering controller contact, data categories,
  purposes, legal bases, recipients/processors, international transfers,
  retention periods, user rights, deletion/export requests, complaint rights, and
  whether automated decision-making/profiling exists.
- Confirm data processing agreements or equivalent processor terms for hosting,
  database/storage, email, push notification delivery, crash reporting/analytics,
  moderation/support tooling, and any future AI services.
- Match App Store / Play Store privacy labels to the real data collected by the
  app, including location, photos, messages, identifiers, diagnostics, and safety
  reports.
- Define minimum age, minors policy, emergency/safety disclaimer, community
  rules, moderation response targets, and account enforcement policy.
- Document retention/deletion behavior for accounts, photos, messages, reports,
  blocks, reviews, auth sessions, push tokens, logs, and backups.
- Re-check consent requirements before adding cookies, advertising, contact
  import, precise background location, analytics, or marketing email.

## Manual Device Checklist

Run this on two physical devices with a preview build:

- User A can install, open, sign in, close the app, reopen, and remain signed in.
- User B can do the same.
- Push token registers on both devices.
- User A creates a session.
- User B sees the session in discovery.
- User B sends interest with an optional message.
- User A receives a push and tapping it opens candidate review.
- User A accepts User B.
- User B receives a push and tapping it opens the accepted session/chat context.
- Either user sends a chat message and the other receives a push that opens chat.
- Session plan update push opens the session/chat workflow.
- User A can report User B from candidate/session/chat context.
- Blocking disables chat, removes pending interest, and hides future discovery/candidate flow.
- Settings exposes Contact Support, Beta Feedback, Community Rules, and Safety Tips.
- Contact Support and Beta Feedback open the device email client or show the support email.
- Community Rules and Safety Tips are readable in both English and German.
- Account deletion removes access and requires a fresh login afterward.

## Remaining Known Beta Risks

- True group sessions are prepared by `maxParticipants`, but the accepted participant model is still one accepted user.
- Waitlist status exists in the backend type, but there is no complete waitlist UX yet.
- Expo SDK audit cleanup requires a planned major SDK upgrade.
- Final App Store / Play Store privacy disclosures still need legal/product review.
