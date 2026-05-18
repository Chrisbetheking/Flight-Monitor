# SerpApi Google Flights provider setup

This patch adds a `serpapi` provider to the Cloudflare Worker.

## 1. Copy files

From the repository root, copy the files in this patch into your repo:

```powershell
Copy-Item ".\serpapi_patch\worker\src\types.ts" ".\worker\src\types.ts" -Force
Copy-Item ".\serpapi_patch\worker\src\providers\provider.ts" ".\worker\src\providers\provider.ts" -Force
Copy-Item ".\serpapi_patch\worker\src\providers\serpapi.ts" ".\worker\src\providers\serpapi.ts" -Force
```

Do not replace your `worker/wrangler.toml` database binding unless you know your D1 `database_id` is preserved.

## 2. Cloudflare Worker variables

In Cloudflare:

```text
Workers & Pages → flight-monitor-api → Settings → Variables
```

Set ordinary variables:

```env
FLIGHT_PROVIDER=serpapi
DEFAULT_CURRENCY=CNY
ALLOWED_ORIGIN=https://flight-monitor-web-v2.pages.dev
NOTIFY_CHANNEL=ntfy
SERPAPI_GL=us
SERPAPI_HL=en
SERPAPI_DEEP_SEARCH=false
```

Set this as a Secret:

```env
SERPAPI_KEY=your_serpapi_key_here
```

Keep your existing secrets:

```env
ADMIN_TOKEN=...
NTFY_TOPIC=...
```

## 3. Deploy

```powershell
cd "E:\新建文件夹 (3)\Flight-Monitor-git"
git add worker/src/types.ts worker/src/providers/provider.ts worker/src/providers/serpapi.ts docs/SERPAPI_SETUP.md
git commit -m "Add SerpApi Google Flights provider"
git push origin main

cd .\worker
npx wrangler deploy --name flight-monitor-api
```

## 4. Test

Open:

```text
https://flight-monitor-api.flight-monitor-hong.workers.dev/api/health
```

The provider should be `serpapi` if your health endpoint displays provider info.

Then open the frontend and click:

```text
Check All
```

Check:

```text
Logs
History
Alerts
```

New price history rows should show provider `serpapi`.

## 5. Recommended test routes

Start with common routes and a single date. Google Flights/SerpApi can return no result for some smaller routes or date/airline combinations.

```text
TFU → SIN
TFU → BKK
TFU → KUL
CTU → BKK
```

For airline, use `3U` first. If no data appears, temporarily remove strict airline expectations by testing a major international route, then switch back to Sichuan Airlines.
