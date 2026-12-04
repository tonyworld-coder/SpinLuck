# PalmPay setup (SpinLuck)

PalmPay replaces Safe Haven as the optional second deposit gateway and optional payout provider. Official docs: [docs.palmpay.com](https://docs.palmpay.com) and [docs-daily.palmpay.com](https://docs-daily.palmpay.com).

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PALMPAY_ENABLED` | `true` when keys are ready |
| `PALMPAY_ENVIRONMENT` | `sandbox` or `production` |
| `PALMPAY_APP_ID` | App ID from PalmPay merchant portal (sent as `Authorization: Bearer {app_id}`) |
| `PALMPAY_MERCHANT_PRIVATE_KEY` | RSA private key for request signing |
| `PALMPAY_PLATFORM_PUBLIC_KEY` | PalmPay platform public key for webhook verification |
| `PALMPAY_COUNTRY_CODE` | HTTP header `CountryCode` (default `NG`) |
| `PALMPAY_VERSION` | API version (default `V1.1`) |
| `PALMPAY_PRODUCT_TYPE` | Pay-in product type (default `pay_wallet` for H5 `checkoutUrl`) |
| `PALMPAY_PAYIN_NOTIFY_URL` | Optional override for pay-in webhook |
| `PALMPAY_PAYOUT_NOTIFY_URL` | Optional override for payout webhook |
| `PAYMENT_DEPOSIT_GATEWAYS` | e.g. `paystack,palmpay` — PalmPay only appears when configured |
| `PAYMENT_WITHDRAWAL_GATEWAY` | `paystack` or `palmpay` |

Bank list and account name verification for PalmPay withdrawals use **Paystack** (same as today when Safe Haven was the payout gateway).

## Webhook URLs (configure in PalmPay portal or use as `notifyUrl` targets)

| Flow | URL |
| --- | --- |
| Pay-in (deposits) | `{APP_URL}/api/palmpay/webhook/payin` |
| Pay-out (withdrawals) | `{APP_URL}/api/palmpay/webhook/payout` |

Use **`https://api.spinluck.ng/api/palmpay/webhook/payin`** when `APP_URL=https://api.spinluck.ng` and the site document root is Laravel’s **`public`** folder. Do **not** put `/public/` in the URL (that path usually 404s).

`PALMPAY_PAYIN_NOTIFY_URL` must match a URL PalmPay can reach over HTTPS. After changing it, run `php artisan config:clear`.

Every minute, `deposits:reconcile-palmpay` (via `schedule:run`) also queries PalmPay for open PalmPay deposits so bank transfers credit even if the webhook fails or the user never returns to the app.

PalmPay expects HTTP **200** with plain text body **`success`** (not JSON).

## Signature

Outbound requests: sort non-empty body fields, `key=value&…`, MD5 uppercase, then RSA-SHA1 with the merchant private key in the `Signature` header.

Inbound webhooks: verify with the platform public key; URL-decode the `sign` field before verification.

## Pay-in flow

1. `POST /api/v2/payment/merchant/createorder` (`productType`: `pay_wallet`)
2. Redirect user to `checkoutUrl`
3. Confirm with `POST /api/v2/payment/merchant/order/queryStatus` (`orderStatus` **2** = success; amounts in **kobo**)

## Pay-out flow

1. `POST /api/v2/merchant/payment/payout`
2. Poll or webhook: `POST /api/v2/merchant/payment/queryPayStatus`
