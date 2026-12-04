# SpinLuck — end-to-end test checklist

Run this on **mobile + desktop** before launch. Use two player accounts and one admin.

## Auth & profile

- [ ] Register new player (terms checkbox required, password min 8)
- [ ] Login / logout (API token invalidated on logout)
- [ ] Idle session: no activity → warning modal → “Stay signed in” resets timer; ignoring it signs out with message on login
- [ ] Forgot password → email link → reset password → login
- [ ] Change password from Profile
- [ ] Profile update (name, phone)
- [ ] Profile photo upload shows in profile and game chat avatar

## Legal

- [ ] Terms / Privacy / Refunds pages open from login, register, and sidebar

## Wallet & payments

- [ ] View wallet balance
- [ ] Initialize Paystack deposit
- [ ] (Optional) Initialize PalmPay deposit when `PAYMENT_DEPOSIT_GATEWAYS` includes `palmpay` and keys are set
- [ ] Complete payment → balance updates
- [ ] Transaction appears in history
- [ ] Withdrawal request (if enabled)
- [ ] Admin approve/reject withdrawal

## Game lobby (desktop + mobile)

- [ ] Lobby loads without hanging
- [ ] Active games list updates
- [ ] Join game — house path picker works on mobile
- [ ] Join button shows pointer / tap works
- [ ] Insufficient balance shows clear error
- [ ] Admin: create game modal scrolls on small screen

## Live game flow

- [ ] Fill lobby (or partial if testing small plan)
- [ ] Pre-start countdown + beeps
- [ ] Spin launches (no stuck “Launching spin…”)
- [ ] Wheel animation + sound
- [ ] Winner / elimination results correct
- [ ] Wallet credited for winner/runner-up
- [ ] Re-open completed game — no re-spin, results static

## Notifications

- [ ] Bell shows unread count
- [ ] Join / lobby full / spin starting notifications
- [ ] Mark read / mark all read
- [ ] Tap notification opens correct game

## Game chat

- [ ] Chat visible only for joined players
- [ ] Send/receive between two players in same game
- [ ] Avatars (photo or initial) on others’ messages
- [ ] After game ends: read-only history + “You can still read messages…”
- [ ] Hide/Show toggle works (cursor pointer)

## UX polish

- [ ] Tab title updates per page (Dashboard, Wallet, etc.)
- [ ] Error boundary: broken page shows reload instead of blank screen
- [ ] PWA install uses PNG icons (192/512) on home screen
- [ ] Referral: Share sheet (mobile) + WhatsApp + copy link
- [ ] Reduced motion: system setting reduces confetti / heavy animation

## Mobile layout

- [ ] Hamburger menu opens/closes
- [ ] Full-width content (no crushed sidebar)
- [ ] Spinner fits screen
- [ ] Notification panel fits screen
- [ ] Game chat input usable on phone keyboard

## Admin

- [ ] Dashboard ops stats load (players, deposits, live games)
- [ ] **Players**: search by name/email/username; open detail drawer (wallet, stats)
- [ ] **Players**: export CSV; suspend / lift suspension (player signed out, cannot join)
- [ ] Create game
- [ ] Cancel live game → refunds
- [ ] Delete empty/completed game
- [ ] Pending withdrawals queue

## Production-only

- [ ] `APP_DEBUG=false` — no stack traces in API errors
- [ ] HTTPS on frontend + API
- [ ] CORS: frontend can call API (no browser block)
- [ ] Queue worker running (`queue:work` cron or Supervisor)
- [ ] Scheduler running (cron every minute: `schedule:run`)
- [ ] On LiteHost: both crons from `deploy/cpanel/cron.example`
- [ ] Deep links work (`/login`, `/wallet`, `/games/:id` refresh — SPA `.htaccess`)
- [ ] `public/storage` serves profile images
- [ ] Paystack webhook credits wallet without opening callback
- [ ] Password reset email arrives
- [ ] Web Push: allow notifications → background tab receives lobby/spin alert (with VAPID configured)
- [ ] Sentry: optional — confirm test error appears in Sentry dashboard when DSN set

## Sign-off

| Tester | Date | Pass / Fail | Notes |
|--------|------|-------------|-------|
|        |      |             |       |
