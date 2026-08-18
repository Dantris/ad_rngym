# Backend Environments

This file describes the minimum backend env differences between local development, preview testing, and production.

## 1. Development

Use this when running the app from your laptop.

Typical values:

```env
NODE_ENV=development
PORT=3000
APP_URL=fitpartner://
ALLOWED_ORIGINS=http://localhost:8081,http://localhost:19006,http://localhost:3000
SENTRY_ENVIRONMENT=development
```

Notes:

- `APP_URL=fitpartner://` is the safest default for mobile verification/reset links.
- Even in development, you usually do not want auth emails to point at `http://localhost:3000`.

## 2. Preview

Use this for closed-beta testers and internal installs.

Typical values:

```env
NODE_ENV=production
PORT=3000
APP_URL=fitpartner://
ALLOWED_ORIGINS=https://your-admin-domain.example
SENTRY_ENVIRONMENT=preview
```

Notes:

- the mobile app does not rely on browser CORS the same way a web app would
- testers should hit a hosted backend, not your laptop LAN IP
- use real Sentry DSNs and real mail delivery here

## 3. Production

Use this for store-ready builds.

Typical values:

```env
NODE_ENV=production
PORT=3000
APP_URL=fitpartner://
ALLOWED_ORIGINS=https://your-admin-domain.example
SENTRY_ENVIRONMENT=production
```

## 4. Required secrets in every non-local environment

- `DATABASE_URL`
- `JWT_SECRET`
- `APP_URL`
- `ALLOWED_ORIGINS`
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`
- `SUPABASE_STORAGE_BUCKET`
- `RESEND_API_KEY`
- `EMAIL_FROM`

`EMAIL_FROM` must use a domain verified in Resend, for example
`FitPartner <hello@mail.your-domain.example>`. Public mailbox domains such as
Gmail, Yahoo, Outlook, or iCloud are rejected as sender identities.
- `ADMIN_PANEL_KEY`
- `SENTRY_DSN`

Production startup rejects:

- `JWT_SECRET` shorter than 32 characters
- `ALLOWED_ORIGINS=*`
- localhost origins in `ALLOWED_ORIGINS`
- non-HTTPS origins in `ALLOWED_ORIGINS`
- invalid `APP_URL` values
- non-HTTPS `SUPABASE_URL`

## 5. Recommendation

For the next closed-beta step:

- keep `APP_URL=fitpartner://`
- host the backend somewhere stable
- point preview mobile builds at that hosted backend
- keep Sentry enabled in preview so tester failures are visible immediately
