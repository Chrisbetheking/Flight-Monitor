# Security Notes

## Where should the login password be stored?

The real login password should be stored as a **Cloudflare Worker secret**:

```bash
npx wrangler secret put ADMIN_TOKEN
```

The frontend should not contain the real password. In this project, the frontend only asks you to enter the password and saves it in your browser `localStorage`. Every API request sends it as:

```txt
Authorization: Bearer your-token
```

The Worker compares it with the secret stored in Cloudflare.

## Why not put API keys in the frontend?

Frontend code is public. Anyone can open browser DevTools and inspect bundled JavaScript. Therefore:

- Flight API keys must be Worker secrets.
- ntfy topic should be Worker secret if you do not want it visible.
- Admin password must be Worker secret.

## Is this enough?

For personal use, yes. For a public multi-user product, you should add real authentication, sessions, user accounts, and per-user authorization.
