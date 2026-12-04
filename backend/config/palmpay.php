<?php

$environment = env('PALMPAY_ENVIRONMENT', 'sandbox');

return [

    'enabled' => filter_var(env('PALMPAY_ENABLED', false), FILTER_VALIDATE_BOOLEAN),

    'environment' => $environment,

    'api_base_url' => $environment === 'production'
        ? 'https://open-gw-prod.palmpay-inc.com'
        : 'https://open-gw-sandbox.palmpay-inc.com',

    'app_id' => env('PALMPAY_APP_ID'),

    'merchant_private_key' => env('PALMPAY_MERCHANT_PRIVATE_KEY'),

    'platform_public_key' => env('PALMPAY_PLATFORM_PUBLIC_KEY'),

    'country_code' => env('PALMPAY_COUNTRY_CODE', 'NG'),

    'version' => env('PALMPAY_VERSION', 'V1.1'),

    /**
     * Enabled PalmPay pay-in product types (same API, different productType).
     * bank_transfer — one-time dynamic virtual account (not static VA / BVN-NIN).
     * pay_wallet — PalmPay wallet H5 checkout.
     */
    'payin_methods' => array_values(array_intersect(
        ['bank_transfer', 'pay_wallet'],
        array_values(array_filter(array_map(
            trim(...),
            explode(',', (string) env('PALMPAY_PAYIN_METHODS', 'bank_transfer,pay_wallet'))
        )))
    )),

    /** Unpaid order lifetime in seconds (1800–86400 per PalmPay). */
    'order_expire_seconds' => (int) env('PALMPAY_ORDER_EXPIRE_SECONDS', 1800),

    /**
     * Optional overrides; defaults are built from APP_URL when empty.
     */
    'payin_notify_url' => env('PALMPAY_PAYIN_NOTIFY_URL'),

    'payout_notify_url' => env('PALMPAY_PAYOUT_NOTIFY_URL'),

    /** Emergency only — accept pay-in webhooks without signature verification. */
    'webhook_skip_verify' => filter_var(env('PALMPAY_WEBHOOK_SKIP_VERIFY', false), FILTER_VALIDATE_BOOLEAN),

];
