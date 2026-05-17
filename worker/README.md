# Worker API

This Worker contains:

- REST API
- D1 database access
- Cron scheduled price collection
- Flight provider abstraction
- ntfy notification

## Endpoints

All endpoints except `/api/health` require:

```txt
Authorization: Bearer <ADMIN_TOKEN>
```

- `GET /api/health`
- `GET /api/dashboard`
- `GET /api/watchlist`
- `POST /api/watchlist`
- `PUT /api/watchlist/:id`
- `DELETE /api/watchlist/:id`
- `POST /api/watchlist/:id/collect`
- `POST /api/collect`
- `GET /api/history?watchId=1&limit=500`
- `GET /api/logs`
- `GET /api/alerts`
