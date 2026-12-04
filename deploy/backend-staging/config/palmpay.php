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

    /** Pay-in product type (pay_wallet returns checkoutUrl for H5). */
    'product_type' => env('PALMPAY_PRODUCT_TYPE', 'pay_wallet'),

    /**
     * Optional overrides; defaults are built from APP_URL when empty.
     */
    'payin_notify_url' => env('PALMPAY_PAYIN_NOTIFY_URL'),

    'payout_notify_url' => env('PALMPAY_PAYOUT_NOTIFY_URL'),

];
