# Release Setup

This app now supports three release profiles through `eas.json`:

- `development`: internal dev client build
- `preview`: internal tester build
- `production`: store-ready build

## 1. Required Expo / EAS environment variables

Create these in Expo EAS project settings, not just in local `.env` files:

- `EXPO_PUBLIC_API_BASE_URL`
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_EAS_PROJECT_ID`
- `EXPO_PUBLIC_SENTRY_DSN`
- `SENTRY_AUTH_TOKEN`
- `SENTRY_ORG`
- `SENTRY_PROJECT`
- optional: `SENTRY_URL`
- optional: `APP_ID_BASE`

Recommended environments:

- `development`
- `preview`
- `production`

## 2. Local app config behavior

`app.config.ts` uses `APP_VARIANT` to generate:

- app name suffix (`Dev`, `Preview`, production plain name)
- iOS bundle identifier
- Android package name

Default base identifier:

- `com.fitpartner.mobile`

You can override that with:

- `APP_ID_BASE=com.yourcompany.fitpartner`

## 3. Build commands

From `frontend/`:

```bash
npx eas build --profile development --platform ios
npx eas build --profile preview --platform ios
npx eas build --profile production --platform ios
```

Equivalent Android builds work the same way with `--platform android`.

## 4. Sentry sourcemaps

Sentry is now wired for runtime reporting and Metro debug IDs.

For build-time sourcemaps:

- set `SENTRY_AUTH_TOKEN` in EAS
- set `SENTRY_ORG`
- set `SENTRY_PROJECT`

For OTA updates:

```bash
eas update --branch preview --environment preview
npx sentry-expo-upload-sourcemaps dist
```

## 5. Before giving the app to testers

- verify `EXPO_PUBLIC_API_BASE_URL` points at a reachable hosted backend
- verify `EXPO_PUBLIC_API_BASE_URL` is HTTPS for preview/production
- verify `EXPO_PUBLIC_SENTRY_DSN` is set
- verify `EXPO_PUBLIC_EAS_PROJECT_ID` is set for preview/production push tokens
- verify push notifications on a real device
- verify Supabase publishable key is the correct project
- verify `APP_ID_BASE` matches the identifiers you want to keep long-term
- run the root `BETA_PRODUCTION_READINESS.md` checklist
