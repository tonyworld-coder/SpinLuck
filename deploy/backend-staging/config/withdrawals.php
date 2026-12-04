<?php

return [

    'automation_enabled' => env('PAYSTACK_WITHDRAWALS_ENABLED', true),

    'min_amount' => (float) env('WITHDRAWAL_MIN_AMOUNT', 100),

    'max_amount' => (float) env('WITHDRAWAL_MAX_AMOUNT', 500000),

    'daily_limit_per_user' => (float) env('WITHDRAWAL_DAILY_LIMIT', 1000000),

    'require_successful_deposit' => env('WITHDRAWAL_REQUIRE_DEPOSIT', true),

    'min_account_age_hours' => (int) env('WITHDRAWAL_MIN_ACCOUNT_AGE_HOURS', 24),

    'name_match_min_percent' => (int) env('WITHDRAWAL_NAME_MATCH_MIN_PERCENT', 40),

];
