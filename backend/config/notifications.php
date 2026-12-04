<?php

return [

    /*
    |--------------------------------------------------------------------------
    | User activity & game notifications (in-app bell + optional web push)
    |--------------------------------------------------------------------------
    |
    | Gmail from noreply@ is reserved for auth/system mail only (verify email,
    | password reset). Wallet and game alerts do not use the mail channel.
    |
    */

    'queue' => env('NOTIFICATIONS_QUEUE', 'default'),

    'tries' => (int) env('NOTIFICATIONS_TRIES', 5),

    'backoff_seconds' => array_map(
        'intval',
        explode(',', env('NOTIFICATIONS_BACKOFF', '30,60,120,300,600'))
    ),

    /*
    | When true, game notifications prefer immediate delivery where supported.
    */
    'deliver_sync' => filter_var(env('NOTIFICATIONS_DELIVER_SYNC', true), FILTER_VALIDATE_BOOLEAN),

];
