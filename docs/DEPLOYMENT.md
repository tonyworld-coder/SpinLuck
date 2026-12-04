# SpinLuck production deployment

Deploy the **Laravel API** (`backend/`) and **React static build** (`frontend/dist/`) on a VPS or shared host with PHP 8.1+, MySQL, and a web server (Nginx recommended).

**Deploying on LiteHost (shared / cPanel)?** Use the step-by-step guide:  
**[LITEHOST-DEPLOY.md](./LITEHOST-DEPLOY.md)** — two sites, SSL, crons for scheduler + queue, SPA `.htaccess`.

## Architecture

| Component | Role |
|-----------|------|
| `yourdomain.com` | React app (`frontend/dist`) |
| `api.yourdomain.com` | Laravel API (`backend/public`) |
| MySQL | Database |
| `queue:work` | Spins, notifications, delayed stages |
| Cron / `schedule:work` | Finalize lobbies every minute |

Local dev uses `QUEUE_CONNECTION=sync` (no worker). **Production must use `database` + workers.**

---

## 1. Server setup

```bash
# Ubuntu example
sudo apt update
sudo apt install nginx mysql-server php8.2-fpm php8.2-mysql php8.2-mbstring php8.2-xml php8.2-curl composer
```

Clone the repo to e.g. `/var/www/spinluck`.

---

## 2. Backend

```bash
cd /var/www/spinluck/backend
cp .env.production.example .env
nano .env   # set DB, APP_URL, FRONTEND_URL, Paystack, mail, ADMIN_*, SUPPORT_EMAIL
composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan db:seed --force   # game plans + admin (set ADMIN_* in .env first)
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

Or on Windows / PowerShell tooling: `.\scripts\production-install.ps1` (migrates **and seeds**).

**Required `.env` values:**

- `APP_ENV=production`, `APP_DEBUG=false`
- `APP_URL=https://api.yourdomain.com`
- `FRONTEND_URL=https://yourdomain.com` (CORS + Paystack callback + password-reset links)
- `QUEUE_CONNECTION=database`
- `FILESYSTEM_DISK=public` (profile images)
- Paystack **live** keys (`PAYSTACK_*`)
- SMTP (`MAIL_*`) so forgot-password emails actually send
- `FRONTEND_URL` must match the live site so emails load `email-logo.png` from the React build (`frontend/public/email-logo.png`); optional `MAIL_LOGO_URL` / `MAIL_LOGO_LINK` in `.env`
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` (min 8 chars) before seeding in production
- `SUPPORT_EMAIL` (shown on legal pages via frontend env)

Point Nginx document root to `backend/public`. See `deploy/nginx/spinluck.conf.example`.

---

## 3. Queue & scheduler

**VPS + Supervisor (recommended for snappy spin stages)** — see `deploy/supervisor/spinluck-queue.conf`.

**Shared hosting / LiteHost (no Supervisor):** run **two** crons every minute — see `deploy/cpanel/cron.example`:

```cron
* * * * * cd /var/www/spinluck/backend && php artisan schedule:run >> /dev/null 2>&1
* * * * * cd /var/www/spinluck/backend && php artisan queue:work database --stop-when-empty --max-time=55 --tries=3 >> /dev/null 2>&1
```

Stage jobs are delayed ~8s in code; on shared hosting they often wait until the next minute tick.

After each deploy:

```bash
php artisan queue:restart
php artisan migrate --force
php artisan config:cache
```

---

## 4. Frontend

On your machine or CI:

```powershell
# Windows
copy frontend\.env.production.example frontend\.env
# Edit frontend/.env — set VITE_API_URL and VITE_SUPPORT_EMAIL
.\scripts\build-frontend.ps1
```

Upload `frontend/dist/` to the web root for `yourdomain.com` (include `.htaccess` from the build for Apache SPA routes).

Build-time vars (`VITE_*`) are baked into the bundle — rebuild after changing the API URL.

---

## 5. Paystack

1. Callback URL: `https://yourdomain.com/payment-success`
2. Webhook URL: `https://api.yourdomain.com/api/paystack/webhook`
3. Put **live** secret + public keys in **backend** `.env` only (checkout is hosted redirect + webhook/verify)

---

## 6. HTTPS

Use Let's Encrypt (Certbot) for both API and frontend domains before going live.

---

## 7. Verify

On the server:

```powershell
.\scripts\production-check.ps1
```

Manual smoke test:

- Register / login / forgot-password reset / change password
- Deposit (Paystack test or live) → wallet credit
- Create game (admin) → join (player) → full lobby → spin → wallet update
- Notifications + game chat on mobile
- Admin withdrawal approve/reject (see [WITHDRAWAL-OPS.md](./WITHDRAWAL-OPS.md))

Full checklist: [E2E-TEST-CHECKLIST.md](./E2E-TEST-CHECKLIST.md)

---

## 8. Laragon (Windows staging)

For a staging box on Laragon:

- Virtual host API → `backend/public`
- Build frontend and serve `dist` or run Vite with production `.env`
- Use `database` queue + `.\scripts\dev-workers.bat` (not `sync` if testing real workers)

---

## Rollback

- Keep DB backups before migrations
- Redeploy previous git tag
- `php artisan config:clear` if env changes don't apply
