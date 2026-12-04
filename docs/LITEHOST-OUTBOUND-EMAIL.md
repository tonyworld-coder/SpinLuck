# LiteHost outbound email (restore Gmail delivery)

Use **cPanel mailbox SMTP** on `mail.spinluck.ng` — the setup that worked before the failover/queue experiments.

## Server `.env` (copy this pattern)

```env
QUEUE_CONNECTION=database

EMAIL_VERIFICATION_QUEUE=false
NOTIFICATIONS_DELIVER_SYNC=true

# noreply@ is for verify email + password reset only (not wallet/game alerts).

MAIL_MAILER=smtp
MAIL_HOST=mail.spinluck.ng
MAIL_PORT=587
MAIL_USERNAME=noreply@spinluck.ng
MAIL_PASSWORD=your_noreply_mailbox_password
MAIL_ENCRYPTION=tls
MAIL_FROM_ADDRESS=noreply@spinluck.ng
MAIL_FROM_NAME=SpinLuck
MAIL_EHLO_DOMAIN=spinluck.ng
MAIL_LOGO_URL=https://spinluck.ng/email-logo.png
MAIL_LOGO_LINK=https://spinluck.ng
```

## Remove these (they broke Gmail or the bell)

Do **not** use on production unless LiteHost support tells you otherwise:

```env
# REMOVE
MAIL_MAILER=failover
MAIL_FAILOVER_MAILERS=sendmail,smtp
EMAIL_VERIFICATION_QUEUE=true
```

After any `.env` edit:

```bash
php artisan config:clear
php artisan view:clear
php artisan queue:restart
```

Do **not** run `php artisan config:cache` until mail tests reach Gmail.

## Enable DKIM (required for Gmail now)

SMTP “accepted” but **no Gmail** almost always means missing or weak authentication.

1. cPanel → **Email** → **Email Deliverability** (or **Authenticate**).
2. Select **spinluck.ng** → **Enable DKIM** → add the TXT record to DNS if not auto-applied.
3. Wait for DNS (15 minutes–24 hours). SPF alone (`v=spf1 a mx ~all`) is often not enough for Gmail.

Optional: DMARC TXT on `_dmarc` — see [EMAIL-GMAIL-SENDER-LOGO.md](./EMAIL-GMAIL-SENDER-LOGO.md).

## Test (SSH on api.spinluck.ng)

```bash
php artisan mail:diagnostics
php artisan mail:test-notification you@gmail.com
```

Then:

- Gmail → All Mail, Spam, Promotions — search `SpinLuck`
- cPanel → **Email → Track Delivery** — failed/deferred vs delivered
- Webmail as `noreply@spinluck.ng` → same Gmail (if webmail fails, fix DKIM/host first)

Avoid running `mail:test` in a loop — LiteHost **`451 smtp_auth_limit_hourly`** pauses sending for about an hour.

## App code (already in current backend zip)

- Verification mail sends **during the request** (not after response shutdown).
- Wallet notifications: **in-app bell first**, then **email** on its own (SMTP failure does not block the bell).

Upload latest **`spinluck-backend-api-upload.zip`** if you have not since **sw-v55**.

## If Gmail still empty after DKIM

1. Paste one **Track Delivery** line (status + error) for a test send.
2. Run [mail-tester.com](https://www.mail-tester.com) once with `mail:test-notification`.
3. Ask LiteHost to confirm outbound to `@gmail.com` is not blocked for your account.

Optional later: [TRANSACTIONAL-EMAIL-BREVO.md](./TRANSACTIONAL-EMAIL-BREVO.md) (third-party SMTP).
