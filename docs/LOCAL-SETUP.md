# Local setup (clone → run)

Use this after cloning the repo on **Windows (Laragon)** or any machine with **PHP 8.1+**, **Composer**, **Node 18+**, and **MySQL**.

## 1. Clone

```powershell
git clone https://github.com/tonyworld-coder/SpinLuck.git
cd SpinLuck
```

Replace the URL with your repository.

## 2. Database

Create an empty MySQL database, e.g. `spinluck`.

## 3. Backend (Laravel API)

```powershell
cd backend
copy .env.example .env
```

Edit `.env`:

- `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` — your MySQL credentials  
- `APP_URL=http://127.0.0.1:8000`  
- `FRONTEND_URL=http://localhost:5173`  

Then:

```powershell
composer install
php artisan key:generate
php artisan migrate
php artisan db:seed
php artisan serve
```

API base: `http://127.0.0.1:8000/api`

### Default admin (from seed)

Values come from `.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, etc.). Defaults in `.env.example` are for **local dev only** — change them before any production deploy.

## 4. Frontend (React + Vite)

New terminal:

```powershell
cd frontend
copy .env.example .env
```

Ensure `VITE_API_URL=http://127.0.0.1:8000/api` matches your API.

```powershell
npm install
npm run dev
```

Open **http://localhost:5173**

## 5. Queues (local vs production)

Local `.env.example` uses `QUEUE_CONNECTION=sync` — spins and notifications run inline; no worker needed.

Production requires `QUEUE_CONNECTION=database` and a queue worker. See [DEPLOYMENT.md](./DEPLOYMENT.md) or [LITEHOST-DEPLOY.md](./LITEHOST-DEPLOY.md).

## 6. Optional integrations

| Feature | Doc |
|--------|-----|
| PalmPay deposits/withdrawals | [PALMPAY-SETUP.md](./PALMPAY-SETUP.md) |
| Web push / VAPID | [WEB-PUSH-SENTRY.md](./WEB-PUSH-SENTRY.md) |
| Outbound email | [LITEHOST-OUTBOUND-EMAIL.md](./LITEHOST-OUTBOUND-EMAIL.md) |

Leave payment keys empty for local UI testing; wallet flows that call external APIs need sandbox credentials.

## Troubleshooting

- **CORS / login fails** — `FRONTEND_URL` and `VITE_API_URL` must match how you open the app.  
- **Composer memory** — `php -d memory_limit=-1 composer install`  
- **Fresh DB** — `php artisan migrate:fresh --seed` (wipes data)