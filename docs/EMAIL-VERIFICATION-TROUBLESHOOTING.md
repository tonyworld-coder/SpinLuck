# Email verification not arriving (Gmail)

**LiteHost setup (default):** [LITEHOST-OUTBOUND-EMAIL.md](./LITEHOST-OUTBOUND-EMAIL.md)

## Quick rules

1. **`MAIL_MAILER=smtp`** + **`mail.spinluck.ng`** + **`noreply@spinluck.ng`** mailbox password.
2. **`EMAIL_VERIFICATION_QUEUE=false`** — send verify mail immediately.
3. **No failover / sendmail-first** — artisan can say “sent” while Gmail gets nothing.
4. **Enable DKIM** in cPanel for `spinluck.ng`.
5. Do not loop **`mail:test`** — causes **`451 smtp_auth_limit_hourly`** (~1 hour pause).

## SSH checks

```bash
cd /var/www/.../api.spinluck.ng
php artisan config:clear
php artisan mail:diagnostics
php artisan mail:test-notification you@gmail.com
php artisan email:send-verification user@example.com
```

- **Fails** → fix `MAIL_*`, `config:clear`.
- **Succeeds, no Gmail** → DKIM, Track Delivery, Spam/Promotions (see LiteHost doc).
- **451 rate limit** → wait ~1 hour; stop repeated tests.

## Logs

```bash
grep -E "Verification email|Password reset email|Notification channel failed|Activity notification email" storage/logs/laravel.log | tail -30
```

## Backup

Admin **Verify user email**; `php artisan email:send-verification user@example.com`.

Optional third-party SMTP: [TRANSACTIONAL-EMAIL-BREVO.md](./TRANSACTIONAL-EMAIL-BREVO.md).
