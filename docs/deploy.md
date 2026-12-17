# Deploying the test server

The test server is the Vercel deployment at **https://waste-manager-two.vercel.app**. It is used for the workshop 1 demo and for user acceptance testing (requirements §13.1). It must use the **test** database, never the pilot or production data.

## How a change goes live

```
merge / push to master
   ├─▶ GitHub Actions CI: lint, typecheck, unit tests, migration check, build, e2e smoke
   └─▶ Vercel production build:  npm run vercel-build
          1. drizzle-kit migrate   (only if MIGRATE_ON_DEPLOY=1; see below)
          2. next build
          3. the new deployment goes live; the old one stays live if any step fails
```

- Vercel runs `npm run vercel-build` instead of `npm run build` because that script exists in `package.json` ([scripts/vercel-build.mjs](../scripts/vercel-build.mjs)). If the project's **Build Command** has been overridden in Vercel, clear the override.
- Migrations run **inside the Vercel build**, before the new code is built. They never run after the new code is already live, and the database URL stays in Vercel, not in GitHub.
- Preview deployments (other branches) never migrate.
- A failed migration fails the build, and the previous deployment keeps serving.

## One-time set-up in Vercel (Project → Settings → Environment Variables)

Set these for the **Production** environment of the test project. Values are never written in the repo or in chat.

| Variable | Value |
|---|---|
| `POSTGRES_URL` | Pooled connection string of the Neon **test** branch |
| `DATABASE_DRIVER` | `neon` |
| `NEXTAUTH_URL` | `https://waste-manager-two.vercel.app` |
| `NEXT_PUBLIC_APP_URL` | `https://waste-manager-two.vercel.app` |
| `NEXTAUTH_SECRET` | A new random secret (`npx auth secret`), not the one used locally |
| `MIGRATE_ON_DEPLOY` | `1` |

After changing variables, redeploy (Deployments → ⋯ → Redeploy) so they take effect.

**Check the database it points to** before loading demo data: `/api/health` reports only `database: ok`, not the host. In Neon, the test branch's **Monitoring** page shows connections when you open the site.

## Loading the demo data (once per test database)

On your own machine, with `POSTGRES_URL` pointing at the **test** branch (for example a separate `.env.test.local` you copy over `.env.local` while you do this):

```powershell
npm run db:migrate
npm run db:seed
npm run db:demo
```

`db:demo` prints what it will add and to which host, and stops. Check the host, then run it for real with a shared demo password set in your shell (it is never printed):

```powershell
$env:DEMO_PASSWORD = Read-Host "Demo password"; npm run db:demo -- --yes; Remove-Item Env:DEMO_PASSWORD
```

It adds:

- **Records:** about 61 days of DEMO data ending yesterday: truck trips, MRF intake (routes A and B), daily sorting, weekly sales, disposals, 24 cooperative members, their deliveries and weekly payments. Every record's notes say `DEMO data (workshop 1)`. People, buyers and vehicles start with `DEMO`.
- **Demo accounts:** one per role, sharing that password, with no forced password change:

| Username | Role | Site |
|---|---|---|
| `demo.county` | County officer | — |
| `demo.supervisor` | MRF supervisor | MRF |
| `demo.clerk` | Data clerk | MRF |
| `demo.coop` | Cooperative admin | — |
| `demo.viewer` | Viewer (partner) | — |

The system administrator account comes from `npm run db:seed`.

It refuses to run twice on the same database. The data cannot be removed piece by piece, because members cannot be deleted. To start clean, reset the Neon test branch from its parent, then run the three commands again.

Switch `.env.local` back to your dev database afterwards.

## Checking a deployment

```powershell
$env:E2E_BASE_URL = "https://waste-manager-two.vercel.app"; npm run test:smoke
```

This checks health (database up, over HTTPS) and the security headers. To include sign-in and the County dashboard, also set `E2E_USERNAME` (for example `demo.county`) and `E2E_PASSWORD` in your shell first. The test then also checks that the session cookie is `Secure` and `HttpOnly`.

`/api/health` returns `version`, the first 7 characters of the deployed commit, so you can see which commit is live.

## Timing a change (P8 exit test step 3)

1. Note the time; push a small change to `master`, ideally one with a migration.
2. Watch Vercel → Deployments; the build log shows `[vercel-build] Applying migrations …`.
3. When `/api/health` shows the new `version`, note the time. The target is under 5 minutes.
