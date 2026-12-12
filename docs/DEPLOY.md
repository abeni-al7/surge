# Deploying

## Database (Neon)

1. Create a project (Surge uses `surge`, aws-eu-central-1, project `red-cake-67668442`).
2. As the owner, run `docs/schema.sql`.
3. Create a role `surge_api` with read_write access to `public` on `neondb`. It can read and write rows but cannot create or drop tables.
4. Use the pooled connection string for that role as `DATABASE_URL`.

## Share server (Render)

A Docker web service from this repository: context `projects/surge/server`, Dockerfile `projects/surge/server/Dockerfile`, Frankfurt.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the `surge_api` pooled connection string |
| `ALLOWED_ORIGINS` | `https://surge-rollouts.vercel.app` (space or comma separated) |
| `TRUSTED_PROXY_HOPS` | `1` (Render's proxy appends one address to `X-Forwarded-For`) |
| `TTL_DAYS` | optional, default 30 |
| `SHARES_PER_HOUR` | optional, default 20 |
| `READS_PER_MINUTE` | optional, default 120 |
| `MAX_BODY_KB` | optional, default 64 |

Without `DATABASE_URL` the server keeps links in memory, which is how it runs locally and in tests.

## Page (Vercel)

The web package imports the core from the workspace, so build locally and deploy the output:

```sh
cd projects/surge/web
VITE_SURGE_API=https://surge-api-n4jv.onrender.com npm run build
cp vercel.json dist/
cd dist && vercel deploy --prod --yes --name surge-rollouts
```

`vercel.json` rewrites `/s/:id` to the page and sets a Content Security Policy whose `connect-src` names the share server and Gemini. Change both if the server moves.

The hosted share server is `surge-api` on Render (Frankfurt, free plan) at `https://surge-api-n4jv.onrender.com`, health at `/api/health`. On the free plan it sleeps when idle, so the first share after a quiet spell takes about half a minute.
