# LiteHost deploy — spinluck.ng (active runbook)

Your panel setup:

| Domain | Document root |
|--------|----------------|
| `spinluck.ng` | `/public_html` |
| `api.spinluck.ng` | `/api.spinluck.ng` → **change to** `/api.spinluck.ng/public` after upload |

Paystack **Live** can wait; use test keys or leave empty and skip wallet funding until [PAYSTACK-LIVE.md](./PAYSTACK-LIVE.md).

---

## Phase A — On your PC (done once per frontend release)

```powershell
cd c:\laragon\www\SpinLuck
.\scripts\build-for-litehost.ps1
```

Upload **everything inside** `frontend/dist/` → **`/public_html`** (include `.htaccess`).

**Upload-only pack (includes `vendor/` — no Composer on server):**

```powershell
.\scripts\prepare-litehost-upload.ps1
```

Or if you already built: `.\scripts\package-litehost-uploads.ps1 -IncludeVendor`

Outputs under `deploy/out/` — see **`UPLOAD-INSTRUCTIONS.txt`**.

| Zip | Extract to |
|-----|------------|
| `spinluck-frontend-public_html.zip` | `/public_html` |
| `spinluck-backend-api-upload.zip` | `/api.spinluck.ng` |

Smaller API zip without vendor: `.\scripts\package-litehost-uploads.ps1` then `composer install` over SSH.

Backend zip **never** includes `.env` or `storage/` (uploads, logs). You can extract with overwrite for code without wiping server secrets or files.

---

## Phase B — LiteHost panel (you)

1. **Databases** → create MySQL DB + user → grant **ALL** on that DB. Note: host (usually `localhost`), database name, username, password.
2. **Domains** → edit `api.spinluck.ng` → set document root to **`/api.spinluck.ng/public`** (after Laravel is uploaded).
3. **SSL** → issue / AutoSSL for `api.spinluck.ng` if padlock is still orange.
4. **PHP** → select **8.2** (or 8.1+) for the API domain / account.
5. **Cron Jobs** → two jobs every minute (paths from SSH `pwd` in backend folder):

```cron
* * * * * cd /home/YOUR_USER/api.spinluck.ng && /usr/local/bin/php artisan schedule:run >> /dev/null 2>&1
* * * * * cd /home/YOUR_USER/api.spinluck.ng && /usr/local/bin/php artisan queue:work database --stop-when-empty --max-time=55 --tries=3 --sleep=1 >> /dev/null 2>&1
```

Replace `YOUR_USER` and `php` path (`which php` over SSH).

---

## Phase C — Upload API

**Option 1 — SFTP / File Manager**

1. Upload the **`backend/`** project into **`/api.spinluck.ng/`** so you have:
   - `/api.spinluck.ng/app`
   - `/api.spinluck.ng/public/index.php`
   - `/api.spinluck.ng/artisan`
2. Do **not** upload local `vendor/` if you will run Composer on the server (smaller upload).
3. Set subdomain document root to **`/api.spinluck.ng/public`**.

**Option 2 — SSH + git**

```bash
cd ~
git clone YOUR_REPO spinluck-src
# or rsync backend to ~/api.spinluck.ng
```

---

## Phase D — SSH install (API)

```bash
cd ~/api.spinluck.ng
cp deploy/litehost/backend.env.example .env
# nano .env — DB_*, ADMIN_PASSWORD (min 8), optional MAIL_*, optional PAYSTACK test keys

composer install --no-dev --optimize-autoloader
php artisan key:generate
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

If `storage:link` fails (symlinks disabled):

```bash
mkdir -p public/storage
cp -a storage/app/public/. public/storage/
```

Permissions: `storage/` and `bootstrap/cache/` writable (often `chmod -R u+rwX storage bootstrap/cache`).

---

## Phase E — Smoke test

1. `https://api.spinluck.ng/api/health` or open site — Laravel should not 500 (if you have a health route; else try `https://api.spinluck.ng` — expect JSON or 404 from API, not server error).
2. `https://spinluck.ng` — app loads, register/login.
3. Admin: credentials from `.env` seed → create game → join from second user.
4. Crons: create a lobby and watch spin stages (may tick ~once per minute on shared hosting).

Full list: [E2E-TEST-CHECKLIST.md](./E2E-TEST-CHECKLIST.md).

---

## `.env` reminders

| Key | Value |
|-----|--------|
| `APP_URL` | `https://api.spinluck.ng` |
| `FRONTEND_URL` | `https://spinluck.ng` |
| `QUEUE_CONNECTION` | `database` |
| `ADMIN_PASSWORD` | set **before** `db:seed` |

Frontend API URL is baked at build time: `https://api.spinluck.ng/api` (see `deploy/litehost/frontend.env`).

### Email (two mailboxes)

| Mailbox | Purpose | `.env` |
|---------|---------|--------|
| `noreply@spinluck.ng` | SMTP **send** (forgot-password) | `MAIL_FROM_ADDRESS`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_HOST`, … |
| `support@spinluck.ng` | **Human** support inbox | `SUPPORT_EMAIL` (API), `VITE_SUPPORT_EMAIL` (frontend build) |

After changing `VITE_SUPPORT_EMAIL`, run `.\scripts\build-for-litehost.ps1` and re-upload `frontend/dist`.

### Paystack (deposits + auto withdrawals)

- Set `PAYSTACK_PUBLIC_KEY` / `PAYSTACK_SECRET_KEY` (live when ready).
- **Webhook URL:** `https://api.spinluck.ng/api/paystack/webhook` — enable **charge.success** and **transfer.success** / **transfer.failed** (or all transfer events).
- Withdrawals use **Transfers** from your Paystack balance; keep enough settlement balance for payouts.
- Optional limits: `WITHDRAWAL_*` keys in `deploy/litehost/backend.env.example`.
- Players must **re-add** old bank accounts (Paystack verify + recipient code).

---

## After code updates

Server:

```bash
cd ~/api.spinluck.ng
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan queue:restart
```

PC: `.\scripts\build-for-litehost.ps1` → re-upload `frontend/dist`.
