# Transactional email with Brevo (optional)

**Default for SpinLuck on LiteHost:** [LITEHOST-OUTBOUND-EMAIL.md](./LITEHOST-OUTBOUND-EMAIL.md) (cPanel `mail.spinluck.ng`).

Use this guide only if you choose **Brevo** instead of LiteHost mailbox SMTP.

No Laravel code changes — only **`.env`** and **DNS** on `spinluck.ng`.

## 1. Create Brevo account

1. Sign up at [brevo.com](https://www.brevo.com) (free tier allows limited transactional sends per day — enough to start).
2. Complete account verification if prompted.

## 2. Add and authenticate your domain

1. Brevo → **Settings** → **Senders, domains & dedicated IPs** → **Domains**.
2. Add **`spinluck.ng`**.
3. Brevo shows **DNS records** (usually DKIM CNAME/TXT and sometimes a Brevo SPF include). Add them in **LiteHost DNS** for `spinluck.ng` (same panel as your current SPF).
4. Wait until Brevo shows the domain as **Verified** (often 15 minutes–48 hours).

## 3. Add sender address

1. Brevo → **Senders** → add **`noreply@spinluck.ng`** (must match what users see).
2. Confirm the verification email if Brevo sends one to that mailbox (or use domain verification only if Brevo allows it after domain is verified).

## 4. Create an SMTP key

1. Brevo → **SMTP & API** → **SMTP**.
2. Generate an **SMTP key** (not your Brevo login password).
3. Note the SMTP server: **`smtp-relay.brevo.com`**, port **587**, encryption **TLS**.

Login username is your **Brevo account email** (the address you use to log into Brevo).

## 5. Production `.env` on `api.spinluck.ng`

Replace LiteHost mailbox SMTP with:

```env
MAIL_MAILER=smtp
MAIL_HOST=smtp-relay.brevo.com
MAIL_PORT=587
MAIL_USERNAME=your-login@email.com
MAIL_PASSWORD=your-brevo-smtp-key
MAIL_ENCRYPTION=tls

MAIL_FROM_ADDRESS=noreply@spinluck.ng
MAIL_FROM_NAME=SpinLuck
MAIL_EHLO_DOMAIN=spinluck.ng

MAIL_LOGO_URL=https://spinluck.ng/email-logo.png
MAIL_LOGO_LINK=https://spinluck.ng

EMAIL_VERIFICATION_QUEUE=false
NOTIFICATIONS_MAIL_ENABLED=true
NOTIFICATIONS_DELIVER_SYNC=true
```

Then on SSH:

```bash
cd /var/www/.../api.spinluck.ng
php artisan config:clear
php artisan view:clear
php artisan mail:diagnostics
php artisan mail:test-notification you@gmail.com
```

Check Gmail (Inbox, Promotions, Spam). In Brevo → **Transactional** → **Logs**, confirm the message shows **Delivered** or the exact error.

## 6. DNS after Brevo (important)

- Keep or merge **SPF**: your SPF TXT should **include Brevo’s include** (Brevo shows the exact string). Do not duplicate multiple SPF TXT records — merge into one `v=spf1 … ~all`.
- **DKIM**: use Brevo’s records (not only cPanel mailbox DKIM).
- Optional **DMARC** on `_dmarc` — see [EMAIL-GMAIL-SENDER-LOGO.md](./EMAIL-GMAIL-SENDER-LOGO.md).

## 7. Rollback to LiteHost SMTP

Comment the Brevo block and restore:

```env
MAIL_HOST=mail.spinluck.ng
MAIL_USERNAME=noreply@spinluck.ng
MAIL_PASSWORD=your-mailbox-password
```

Run `php artisan config:clear` again.

## Alternatives

Same `.env` shape, different host/credentials:

| Provider  | SMTP host              |
|-----------|------------------------|
| SendGrid  | `smtp.sendgrid.net`    |
| Mailgun   | `smtp.mailgun.org`     |
| Postmark  | `smtp.postmarkapp.com` |

Always authenticate **spinluck.ng** in that provider’s panel and use **`noreply@spinluck.ng`** as `MAIL_FROM_ADDRESS`.

## Checklist

- [ ] Domain **spinluck.ng** verified in Brevo
- [ ] Sender **noreply@spinluck.ng** allowed
- [ ] SMTP key in `.env` (not mailbox password)
- [ ] `config:clear` on server
- [ ] `mail:test-notification` arrives in Gmail
- [ ] Brevo transactional log shows delivered
- [ ] Forgot-password and wallet fund tested once
