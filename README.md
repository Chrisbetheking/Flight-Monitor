# Sichuan Flight Monitor

A personal flight price monitoring system built for **Cloudflare Pages + Cloudflare Workers + Cloudflare D1 + Cron Triggers**.

It can monitor Sichuan Airlines flights by default (`3U`), collect prices on a schedule, store historical price data, show charts, and send free mobile notifications through **ntfy** when the price is lower than your target.

> This project is designed for personal monitoring and portfolio/demo use. Flight prices from third-party APIs may be cached or delayed. Always verify the final price on the airline or booking website before buying.

## What is included

- React + TypeScript frontend
- Cloudflare Worker API
- Cloudflare D1 database
- Cloudflare Cron Trigger scheduled collection
- Mock data provider, so the system works before you connect a real flight API
- Amadeus provider placeholder/implementation for real API usage
- Default airline filter: Sichuan Airlines `3U`
- Custom origin, destination, date range, target price, currency, airline code
- Manual collection button
- Auto collection via Cron
- Price history chart
- Collection logs
- Alert logs
- ntfy notification support
- Admin token protection

## Architecture

```txt
Cloudflare Pages frontend
        ↓
Cloudflare Worker API
        ↓
Cloudflare D1 database
        ↓
Cloudflare Cron Trigger collects prices every 3 hours
        ↓
ntfy notification when price <= target price
```

Your admin password/API token is **not placed in the frontend code**. It is stored as a Cloudflare Worker secret named `ADMIN_TOKEN`. The frontend asks you to enter it locally in the browser and sends it to the Worker in the `Authorization` header.

## Project structure

```txt
sichuan-flight-monitor/
├─ frontend/                  # Cloudflare Pages / Vite React app
├─ worker/                    # Cloudflare Worker API + Cron + D1
├─ docs/                      # Setup notes
└─ README.md
```

---

# Quick start

## 1. Deploy the Worker first

```bash
cd worker
npm install
```

Create a D1 database:

```bash
npx wrangler d1 create sichuan-flight-monitor
```

Copy the returned `database_id` into `worker/wrangler.toml`.

Run migrations:

```bash
npx wrangler d1 migrations apply sichuan-flight-monitor --remote
```

Set secrets:

```bash
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put NTFY_TOPIC
```

`ADMIN_TOKEN` is your private login password for this tool.

`NTFY_TOPIC` is your ntfy topic, for example:

```txt
wanghong-flight-alert-8f3k29xq
```

Deploy:

```bash
npm run deploy
```

You will get a Worker URL like:

```txt
https://sichuan-flight-monitor-api.yourname.workers.dev
```

Open health check:

```txt
https://your-worker-url/api/health
```

## 2. Deploy the frontend to Cloudflare Pages

```bash
cd frontend
npm install
npm run build
```

In Cloudflare Pages, connect this GitHub repo and set:

```txt
Root directory: frontend
Build command: npm run build
Output directory: dist
```

Set this Pages environment variable:

```txt
VITE_API_BASE_URL=https://your-worker-url
```

Deploy the frontend. Open the site, enter your `ADMIN_TOKEN`, and start using it.

---

# Local development

## Worker

```bash
cd worker
npm install
npm run dev
```

For local D1:

```bash
npx wrangler d1 migrations apply sichuan-flight-monitor --local
```

## Frontend

```bash
cd frontend
npm install
npm run dev
```

Create `frontend/.env.local`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8787
```

---

# Flight providers

## Mock mode

Default mode is mock:

```toml
FLIGHT_PROVIDER = "mock"
```

This generates realistic demo prices and lets the full system work without any paid API.

## Amadeus mode

Set Worker variables/secrets:

```bash
npx wrangler secret put AMADEUS_CLIENT_ID
npx wrangler secret put AMADEUS_CLIENT_SECRET
```

In `worker/wrangler.toml`:

```toml
FLIGHT_PROVIDER = "amadeus"
AMADEUS_ENV = "test"
```

For production Amadeus API, change:

```toml
AMADEUS_ENV = "production"
```

You may need approval/API access depending on your Amadeus account and target market.

---

# ntfy setup

1. Install `ntfy` from the App Store.
2. Subscribe to a long random topic, for example:

```txt
wanghong-flight-alert-8f3k29xq
```

3. Set the same topic as Worker secret:

```bash
npx wrangler secret put NTFY_TOPIC
```

When a monitored price is lower than your target, the Worker will send a mobile notification.

---

# Security model

This is a personal tool, so it uses a simple admin-token model:

- `ADMIN_TOKEN` is stored as a Cloudflare Worker secret.
- The frontend never contains your real token.
- You enter the token in the browser after opening the site.
- The token is stored in your browser `localStorage` for convenience.
- All `/api/*` endpoints except `/api/health` require this token.

For personal use this is enough. If you later want public multi-user access, add real authentication.

---

# Recommended first watch

Example:

```txt
Name: TFU to KUL Sichuan Airlines
Origin: TFU
Destination: KUL
Start date: 2026-07-01
End date: 2026-07-07
Airline: 3U
Target price: 1200
Currency: CNY
```

---

# Notes

- Do not put API keys in frontend code.
- Do not expose your `ADMIN_TOKEN` publicly.
- Do not send sensitive personal information through ntfy public topics.
- This tool monitors prices. It does not book tickets.
