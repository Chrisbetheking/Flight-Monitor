# Deployment Guide

## 1. Cloudflare Worker + D1

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create sichuan-flight-monitor
```

Copy the returned database id into `worker/wrangler.toml`.

```bash
npx wrangler d1 migrations apply sichuan-flight-monitor --remote
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put NTFY_TOPIC
npm run deploy
```

Keep `FLIGHT_PROVIDER = "mock"` until the whole system runs successfully.

## 2. Cloudflare Pages frontend

Create a Pages project from GitHub.

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`

Set Pages environment variable:

```txt
VITE_API_BASE_URL=https://your-worker-url.workers.dev
```

Then deploy.

## 3. Test flow

1. Open frontend URL.
2. Enter Worker URL and your `ADMIN_TOKEN`.
3. Click **Check All**.
4. Confirm dashboard and chart have data.
5. Open ntfy on your phone and check if low-price alerts arrive.

## 4. Enable Amadeus later

Set secrets:

```bash
npx wrangler secret put AMADEUS_CLIENT_ID
npx wrangler secret put AMADEUS_CLIENT_SECRET
```

Change in `wrangler.toml`:

```toml
FLIGHT_PROVIDER = "amadeus"
AMADEUS_ENV = "test"
```

Redeploy:

```bash
npm run deploy
```
