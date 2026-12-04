# Web Push & Sentry setup

## Sentry

1. Create a project at [sentry.io](https://sentry.io) (Laravel + React, or separate projects).
2. **API** `.env`:
   - `SENTRY_LARAVEL_DSN=https://…`
   - `SENTRY_TRACES_SAMPLE_RATE=0.1` (optional)
3. **Frontend** `.env` before `npm run build`:
   - `VITE_SENTRY_DSN=https://…` (browser DSN)
4. Deploy, then trigger a test error in staging to confirm events arrive.

Leave DSN empty locally to disable reporting.

## Web Push

1. On the API server:
   ```bash
   php artisan spinluck:vapid-keys
   ```
2. Copy `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and set `VAPID_SUBJECT=mailto:support@yourdomain.com` in API `.env`.
3. Run `php artisan migrate --force` (creates `push_subscriptions`).
4. **Frontend** `.env` (recommended — avoids extra API call at subscribe time):
   - `VITE_VAPID_PUBLIC_KEY=` (same value as `VAPID_PUBLIC_KEY`)
5. Rebuild and upload `frontend/dist/`.
6. In the app: accept the **Allow** prompt (or enable notifications in browser settings), then join a game — lobby/spin/win alerts should fire via service worker when the tab is in the background.

**Requirements:** HTTPS, service worker (`sw.js`), production build (SW registered on load).
