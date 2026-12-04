# SpinLuck

Full-stack real-money-style **game lobby platform**: players join color stakes, watch a live spin, and receive wallet payouts. Built as a **Laravel REST API** and a **React PWA** (installable, service worker, push-ready).

**Live product (example):** [spinluck.ng](https://spinluck.ng) — production config and secrets are **not** in this repository.

---

## Highlights (portfolio)

- **Game engine** — Multi-stage and single-stage lobbies, 2-player duels with random color pairs, mega/shared draws, lobby countdowns, spin lifecycle, refunds on cancel.
- **Wallet & payments** — Deposits and withdrawals via **PalmPay** and **Paystack** (config-driven fees, webhooks, reconciliation hooks).
- **Player experience** — Game lobby, live game view + wheel, in-app notifications, optional web push, email verification, referral codes (profile).
- **Admin** — Users, withdrawals, maintenance, announcements, game operations.
- **Ops** — Queue-backed notifications, scheduled lobby finalization, LiteHost/cPanel and VPS deploy docs, production zip scripts.

## Tech stack

| Layer | Technology |
|--------|------------|
| API | PHP 8.1+, Laravel 10, Sanctum |
| Database | MySQL |
| Frontend | React 19, Vite, React Router, Tailwind CSS |
| Payments | PalmPay, Paystack |
| Other | PWA (`sw.js`), optional Sentry, Web Push (VAPID) |

## Repository layout

```
SpinLuck/
├── backend/          # Laravel API (artisan, app/, routes/, database/)
├── frontend/         # React SPA (src/, public/)
├── docs/             # Deploy, payments, email, testing
├── deploy/           # LiteHost env examples, Apache notes, zip scripts
└── scripts/          # build-for-litehost.ps1, rebuild-deploy-zips.ps1
```

---

## Quick start (local)

**Detailed steps:** [docs/LOCAL-SETUP.md](docs/LOCAL-SETUP.md)

**Prerequisites:** PHP 8.1+, Composer, Node 18+, MySQL (e.g. [Laragon](https://laragon.org/) on Windows).

```powershell
# From repo root — backend
cd backend
copy .env.example .env
# Edit DB_* in .env, then:
composer install
php artisan key:generate
php artisan migrate
php artisan db:seed
php artisan serve

# Second terminal — frontend
cd frontend
copy .env.example .env
npm install
npm run dev
```

- App: http://localhost:5173  
- API: http://127.0.0.1:8000/api (`VITE_API_URL` in `frontend/.env`)

Seeded admin credentials are defined in `backend/.env.example` (`ADMIN_*`) — **local development only.**

---

## Documentation

| Guide | Purpose |
|-------|---------|
| [docs/LOCAL-SETUP.md](docs/LOCAL-SETUP.md) | Clone → run locally |
| [docs/GITHUB-PUBLISH.md](docs/GITHUB-PUBLISH.md) | Push to GitHub |
| [docs/LITEHOST-DEPLOY.md](docs/LITEHOST-DEPLOY.md) | Shared hosting (spinluck.ng-style) |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | VPS / production |
| [docs/E2E-TEST-CHECKLIST.md](docs/E2E-TEST-CHECKLIST.md) | Pre-launch QA |
| [docs/PALMPAY-SETUP.md](docs/PALMPAY-SETUP.md) | PalmPay sandbox/live |
| [docs/WITHDRAWAL-OPS.md](docs/WITHDRAWAL-OPS.md) | Admin payout flow |

Production builds (Windows): `scripts\rebuild-deploy-zips.ps1` — outputs zips under `deploy/out/` (not committed).

---

## Security & configuration

- Copy **`.env.example`** → **`.env`**; never commit `.env` files or payment keys.
- `backend/.env.production.example` and `deploy/litehost/` hold production-oriented templates.
- Gamble responsibly; comply with local law and platform terms for real-money features.

---

## License

Proprietary / all rights reserved unless you add a `LICENSE` file for open source. Suitable for **portfolio review**; contact the author for reuse.