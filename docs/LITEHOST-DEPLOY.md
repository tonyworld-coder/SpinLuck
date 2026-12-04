# SpinLuck → LiteHost deploy guide

**Deploying `spinluck.ng` now?** Use the active runbook: **[LITEHOST-SPINLUCK-NG.md](./LITEHOST-SPINLUCK-NG.md)**.

Shared hosting (Apache / cPanel-style). Two sites on one account:
- **Frontend:** `yourdomain.com` → React build (`frontend/dist`)
- **API:** `api.yourdomain.com` → Laravel (`backend/public`)

Full generic notes: [DEPLOYMENT.md](./DEPLOYMENT.md).  
E2E before real money: [E2E-TEST-CHECKLIST.md](./E2E-TEST-CHECKLIST.md).  
Withdrawals: [WITHDRAWAL-OPS.md](./WITHDRAWAL-OPS.md).

---

## 0. Before you touch the server

Do these on your PC:

1. Domain DNS ready (A records for `yourdomain.com` and `api.yourdomain.com`).
2. Paystack account — **test** keys for trial, **live** for real users.
3. SMTP credentials (password-reset emails).
4. Strong admin password for seeding.

Build the frontend locally (Vite bake-in of API URL):

```powershell
cd c:\laragon\www\SpinLuck
copy frontend\.env.production.example frontend\.env
# Edit frontend/.env:
#   VITE_API_URL=https://api.yourdomain.com/api
#   VITE_SUPPORT_EMAIL=support@yourdomain.com
.\scripts\build-frontend.ps1
```

Confirm `frontend/dist/` contains `index.html`, assets, and **`.htaccess`** (SPA deep links).

---

## 1. Create the two sites in LiteHost

1. Add **main site** `yourdomain.com` (or park your domain).
2. Add **addon / second site** `api.yourdomain.com`.
3. Enable free SSL on both (auto-issue).
4. Set PHP **8.2** (or 8.1–8.4) on the **API** site.
5. Create one MySQL database + user; note host (often `localhost`), db name, user, password.

---

## 2. Upload the API (Laravel)

Preferred: SSH + git or SFTP.

Suggested layout:

```text
~/spinluck/
  backend/          ← full Laravel project (composer, artisan, app, …)
  # api.yourdomain.com document root MUST be:
  #   ~/spinluck/backend/public
```

If the panel only lets you upload into a `public_html`-style folder:

- Put Laravel **outside** web root if possible, OR
- Put the whole `backend` tree so that the site’s document root points at `backend/public` only  
  (never expose `.env`, `vendor` secrets outside `public`).

Then over SSH:

```bash
cd ~/spinluck/backend
cp .env.production.example .env
nano .env   # fill values below
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

### Required `.env` (API)

| Key | Example |
|-----|---------|
| `APP_ENV` | `production` |
| `APP_DEBUG` | `false` |
| `APP_URL` | `https://api.yourdomain.com` |
| `FRONTEND_URL` | `https://yourdomain.com` |
| `DB_*` | LiteHost MySQL values |
| `QUEUE_CONNECTION` | `database` |
| `FILESYSTEM_DISK` | `public` |
| `PAYSTACK_*` | test or live keys |
| `MAIL_*` | real SMTP |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | strong password (min 8) before seed |
| `SUPPORT_EMAIL` | your support inbox |

### If `storage:link` fails (no symlinks)

```bash
mkdir -p public/storage
# Ask LiteHost support, or mirror files:
cp -a storage/app/public/. public/storage/
```

Keep `storage/` and `bootstrap/cache/` writable (often `775` / owned by your user).

---

## 3. Upload the frontend (React)

Upload **contents** of `frontend/dist/` into the document root of `yourdomain.com`  
(e.g. `public_html/` for that site) — including `.htaccess`.

Do **not** upload `node_modules` or source unless you like clutter.

Rebuild + re-upload whenever you change `VITE_API_URL` or support email.

---

## 4. Crons (critical)

In cPanel → Cron Jobs (API site / same account), add **two** every-minute jobs.  
Copy from `deploy/cpanel/cron.example` and fix paths + `php` binary (`which php` over SSH).

1. `php artisan schedule:run` — lobby finalize  
2. `php artisan queue:work database --stop-when-empty --max-time=55 --tries=3` — spins / stages / mail

Without both, games stall and wallets/notifications lag.

**Expectation:** stages are designed for ~8s gaps; on LiteHost they may wait until the **next minute** when the queue cron runs. Test this on the free trial.

---

## 5. Paystack

1. Callback: `https://yourdomain.com/payment-success`
2. Webhook: `https://api.yourdomain.com/api/paystack/webhook`
3. Keys only in **backend** `.env` (not the React build)

---

## 6. Smoke test (trial)

1. Open `https://yourdomain.com` → register / login  
2. Admin login (seeded email/password) → create a game  
3. Fund wallet (Paystack test) → join → fill lobby → watch spin/stages  
4. Forgot password (check SMTP / mail logs)  
5. Withdrawal request → admin approve path  

Then run [E2E-TEST-CHECKLIST.md](./E2E-TEST-CHECKLIST.md) on phone + desktop.

---

## 7. After each code update

```bash
cd ~/spinluck/backend
git pull   # or re-upload changed files
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan queue:restart
```

Rebuild frontend locally and re-upload `dist/`.

---

## LiteHost vs VPS (quick reminder)

| Need | LiteHost shared | VPS + Supervisor |
|------|-----------------|------------------|
| Dual sites, MySQL, SSL, SSH | Yes | Yes |
| Minute cron schedule | Yes | Yes |
| Near-instant queue (8s stage delay) | Soft — ~1 min ticks | Yes (`deploy/supervisor`) |

If trial stage timing feels too slow for players, move API to a small VPS later; front can stay on LiteHost.

---

## Checklist before real users

- [ ] `APP_DEBUG=false`, HTTPS on both sites  
- [ ] Both crons running  
- [ ] Paystack webhook verified (test deposit)  
- [ ] SMTP password reset works  
- [ ] Admin password changed / strong seed used  
- [ ] DB backup enabled or scheduled export  
- [ ] Withdrawal ops owned (see WITHDRAWAL-OPS.md)  
