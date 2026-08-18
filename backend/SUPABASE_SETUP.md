# Supabase Setup

This backend is now configured for PostgreSQL so it can run against Supabase.

## Important distinction

Supabase gives you two different kinds of values:

- Frontend project values:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Backend database value:
  - `DATABASE_URL`
- Backend storage/admin values:
  - `SUPABASE_URL`
  - `SUPABASE_SECRET_KEY`
  - `SUPABASE_STORAGE_BUCKET`

The frontend values are safe for the client app and are not enough for Prisma.
For the backend, you still need the Postgres connection string from `Connect`.

## 1. Create or choose a Supabase project

From the Supabase dashboard:

- Open your project
- Click `Connect`
- Copy the `Supavisor session mode` connection string on port `5432`

Use that value for `DATABASE_URL` in [backend/.env](/Users/adriandever/Documents/Development/Dev25/ad_rngym/ad_rngym/backend/.env).

Example shape:

```env
DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[PASSWORD]@[REGION].pooler.supabase.com:5432/postgres
```

## 2. Update backend env vars

Fill in at least:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL=...
JWT_SECRET=...
APP_URL=fitpartner://
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SECRET_KEY=...
SUPABASE_STORAGE_BUCKET=profile-photos
ALLOWED_ORIGINS=http://localhost:8081,http://localhost:19006,http://localhost:3000
RESEND_API_KEY=
EMAIL_FROM=
```

`SUPABASE_SECRET_KEY` stays on the backend only. It is what lets the server upload profile photos to Supabase Storage without exposing admin credentials to the app.

Important:

- set `APP_URL=fitpartner://` for real mobile verification and password-reset links
- do not leave auth emails pointing at `http://localhost:3000` once testers are involved

## 3. Update frontend env vars

Expo uses the `EXPO_PUBLIC_` prefix, not `NEXT_PUBLIC_`.

In `frontend/.env`:

```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:3000
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

## 4. Apply the schema

From `backend/`:

```bash
npm run prisma:generate
npm run prisma:deploy
```

If you want quick local iteration against a blank database instead of migrations:

```bash
npm run db:push
```

## 5. Seed demo data

```bash
npm run db:seed
```

The seed creates:

- `alice@example.com` / `Passw0rd!`
- `bob@example.com` / `Passw0rd!`
- `charlie@example.com` / `Passw0rd!`

`alice` and `charlie` are verified and located near each other in Berlin, which makes discovery easier to demo.

## 6. Environment guidance

For development vs preview vs production backend values, see:

- [ENVIRONMENTS.md](/Users/adriandever/Documents/Development/Dev25/ad_rngym/ad_rngym/backend/ENVIRONMENTS.md)
