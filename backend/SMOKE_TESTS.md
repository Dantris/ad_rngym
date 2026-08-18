# Smoke Tests

The backend now includes a lightweight smoke test that exercises a real temporary-user lifecycle against the actual Express app:

- register
- fetch `me`
- update profile
- change password
- re-login
- create activity
- delete activity
- delete account

## Run it

From `backend/`:

```bash
npm run test:smoke
```

## How it works

- boots the exported Express `app` in test mode on a random local port
- uses a temporary email address for every run
- force-verifies that temporary account directly in Prisma so activity creation can be exercised
- cleans up the temporary user and activity data afterward

## Environment behavior

The test loads `backend/.env` first, then sets `NODE_ENV=test`.

That means:

- it can run against the same Supabase database you already use locally
- if you want a separate test database later, add `backend/.env.test`

Recommended future upgrade:

- point `DATABASE_URL` in `.env.test` to a dedicated staging/test database
- run the same smoke test there in CI
