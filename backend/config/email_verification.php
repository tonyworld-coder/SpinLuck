<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Queue verification emails
    |--------------------------------------------------------------------------
    |
    | When true, verification mail is sent by a queue worker with retries
    | instead of inline SMTP during the HTTP request. Requires a running
    | queue worker (see deploy/litehost cron.example).
    |
    */

    'queue' => env('EMAIL_VERIFICATION_QUEUE', false),

    'connection' => env('EMAIL_VERIFICATION_QUEUE_CONNECTION', env('QUEUE_CONNECTION', 'database')),

    'queue_name' => env('EMAIL_VERIFICATION_QUEUE_NAME', env('NOTIFICATIONS_QUEUE', 'default')),

    'tries' => (int) env('EMAIL_VERIFICATION_TRIES', 8),

    'backoff' => array_map(
        'intval',
        explode(',', env('EMAIL_VERIFICATION_BACKOFF', '30,60,120,300,600,900,1800'))
    ),

];
