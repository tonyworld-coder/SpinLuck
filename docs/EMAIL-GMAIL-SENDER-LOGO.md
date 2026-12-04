# SpinLuck logo in Gmail (inbox avatar)

Gmail shows a **round sender logo** next to messages (like Paystack or LinkedIn) when your domain is set up for **BIMI** and strong authentication. The logo inside the email body is separate (`email-logo.png` via `MAIL_LOGO_URL`).

## What we ship in the app

| Asset | URL (production) |
|--------|------------------|
| Email header (inside message) | `https://spinluck.ng/email-logo.png` |
| BIMI logo (DNS) | `https://spinluck.ng/bimi-logo.svg` |

After each frontend deploy, confirm both URLs open in a browser (no login required).

## 1. Send from your domain

In API `.env` (not in deploy zip):

```env
MAIL_FROM_ADDRESS=noreply@spinluck.ng
MAIL_FROM_NAME=SpinLuck
MAIL_LOGO_URL=https://spinluck.ng/email-logo.png
MAIL_LOGO_LINK=https://spinluck.ng
MAIL_EHLO_DOMAIN=spinluck.ng
```

Use the **same domain** for SMTP/DKIM as in `MAIL_FROM_ADDRESS` (e.g. `mail.spinluck.ng` with LiteHost).

## 2. SPF, DKIM, DMARC (required for BIMI)

In your DNS panel for **spinluck.ng**:

**SPF** (example — adjust to LiteHost’s docs):

```text
TXT @  v=spf1 include:_spf.litehost.ng ~all
```

**DKIM** — enable in hosting mail panel; add the TXT record they give you (often `default._domainkey`).

**DMARC** (minimum for BIMI; use your own reporting inbox):

```text
TXT _dmarc  v=DMARC1; p=quarantine; adkim=s; aspf=s; pct=100; rua=mailto:dmarc@spinluck.ng
```

For stricter BIMI/Gmail, you can move to `p=reject` once mail is stable.

Check alignment: send a test from production and use [Google Admin Toolbox Message header](https://toolbox.googleapps.com/apps/messageheader/) or Mail-Tester — **DKIM and SPF should pass** and align with `spinluck.ng`.

## 3. BIMI DNS record

Add (replace domain if you use a subdomain only for mail — BIMI is on the **From** domain):

```text
TXT default._bimi.spinluck.ng  v=BIMI1; l=https://spinluck.ng/bimi-logo.svg;
```

- Logo must stay **HTTPS**, **square**, and reachable worldwide.
- Propagation can take up to 48 hours.

## 4. Gmail and the verified mark (VMC)

Google often shows BIMI logos only when you also publish a **Verified Mark Certificate (VMC)** on the BIMI record (`a=` URL). VMCs are trademark-based and paid (via an approved CA). Without VMC, Gmail may still show a generic avatar even when BIMI is correct.

**Free partial fallback:** register the **exact** `MAIL_FROM_ADDRESS` at [Gravatar](https://gravatar.com) and upload `icon-512.png`. Some clients use Gravatar; Gmail inbox list is primarily BIMI/VMC.

## 5. Quick test

```bash
php artisan mail:test you@gmail.com
```

Open the message on mobile Gmail: you should at least see the **SpinLuck logo in the email header**. Inbox circle logo depends on BIMI/VMC + Google’s rollout.

## Checklist

- [ ] `https://spinluck.ng/bimi-logo.svg` loads
- [ ] `https://spinluck.ng/email-logo.png` loads
- [ ] SPF + DKIM pass on test mail
- [ ] DMARC `p=quarantine` or `p=reject`
- [ ] `default._bimi` TXT published
- [ ] (Optional) VMC for Gmail inbox logo
- [ ] (Optional) Gravatar for `noreply@spinluck.ng`
