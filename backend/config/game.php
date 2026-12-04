<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Pre-start buffer (seconds) after lobby is 100% full before the engine runs.
    |--------------------------------------------------------------------------
    */
    'pre_start_seconds' => (int) env('GAME_PRE_START_SECONDS', 45),

    /*
    |--------------------------------------------------------------------------
    | Admin-selectable entry stakes when creating a game (₦).
    |--------------------------------------------------------------------------
    */
    'default_entry_fee' => (float) env('GAME_DEFAULT_ENTRY_FEE', 100),

    'allowed_entry_fees' => array_map(
        'floatval',
        array_filter(array_map('trim', explode(',', env('GAME_ALLOWED_ENTRY_FEES', '100,200,500,1000'))))
    ),

    /*
    |--------------------------------------------------------------------------
    | Delay between multi-stage spins (seconds).
    |--------------------------------------------------------------------------
    */
    'stage_delay_seconds' => (int) env('GAME_STAGE_DELAY_SECONDS', 8),

    /*
    |--------------------------------------------------------------------------
    | Client wheel animation length (ms). Keep in sync with VITE_SPIN_DURATION_MS.
    |--------------------------------------------------------------------------
    */
    'spin_duration_ms' => (int) env('GAME_SPIN_DURATION_MS', 12000),

    /*
    |--------------------------------------------------------------------------
    | Allow starting with fewer than max_players (local/staging only).
    |--------------------------------------------------------------------------
    */
    'allow_partial_start' => (bool) env('GAME_ALLOW_PARTIAL_START', false),

    /*
    |--------------------------------------------------------------------------
    | Legacy — only used when allow_partial_start is true.
    |--------------------------------------------------------------------------
    */
    'min_players' => (int) env('GAME_MIN_PLAYERS', 2),

    /*
    |--------------------------------------------------------------------------
    | Join window (seconds) by plan max_players. Mega plans use scheduled_draw.
    |--------------------------------------------------------------------------
    */
    'join_windows' => [
        2 => (int) env('GAME_JOIN_WINDOW_2', 600),            // 10 minutes (2-Man Spin)
        10 => (int) env('GAME_JOIN_WINDOW_10', 7200),         // 2 hours
        20 => (int) env('GAME_JOIN_WINDOW_20', 14400),        // 4 hours
        50 => (int) env('GAME_JOIN_WINDOW_50', 21600),        // 6 hours
        100 => (int) env('GAME_JOIN_WINDOW_100', 43200),      // 12 hours
        250 => (int) env('GAME_JOIN_WINDOW_250', 64800),      // 18 hours
        500 => (int) env('GAME_JOIN_WINDOW_500', 86400),      // 24 hours
        1000 => (int) env('GAME_JOIN_WINDOW_1000', 172800),   // 48 hours
        2500 => (int) env('GAME_JOIN_WINDOW_2500', 216000),   // 60 hours
        5000 => (int) env('GAME_JOIN_WINDOW_5000', 259200),    // 72 hours
        10000 => (int) env('GAME_JOIN_WINDOW_10000', 259200), // 72 hours (mega+ use scheduled draw)
    ],

    /*
    |--------------------------------------------------------------------------
    | Plans at or above this size require admin scheduled_draw_at on create.
    |--------------------------------------------------------------------------
    */
    'scheduled_draw_required_from' => (int) env('GAME_SCHEDULED_DRAW_FROM', 10000),

    /*
    |--------------------------------------------------------------------------
    | Minimum days ahead for admin scheduled_draw_at by plan max_players.
    |--------------------------------------------------------------------------
    */
    'scheduled_draw_minimum_days' => [
        10000 => (int) env('GAME_SCHEDULED_MIN_DAYS_10K', 3),
        100000 => (int) env('GAME_SCHEDULED_MIN_DAYS_100K', 7),
        1000000 => (int) env('GAME_SCHEDULED_MIN_DAYS_1M', 14),
    ],

    /*
    |--------------------------------------------------------------------------
    | Suggested scheduling window (days) shown to admins in the UI.
    |--------------------------------------------------------------------------
    */
    'scheduled_draw_recommended_days' => [
        10000 => ['min' => 3, 'max' => 7],
        100000 => ['min' => 7, 'max' => 14],
        1000000 => ['min' => 14, 'max' => 30],
    ],

    /*
    |--------------------------------------------------------------------------
    | Seconds remaining when join / start countdown turns urgent.
    |--------------------------------------------------------------------------
    */
    'countdown_urgent_seconds' => (int) env('COUNTDOWN_URGENT_SECONDS', 15),

    /*
    |--------------------------------------------------------------------------
    | 1M-player plan: fixed payouts at reference entry (default ₦200).
    | Scales linearly with entry_fee.
    |--------------------------------------------------------------------------
    */
    'million_player_payouts' => [
        'reference_entry_fee' => (float) env('GAME_MILLION_REF_ENTRY', 200),
        'winner_share' => (float) env('GAME_MILLION_WINNER_SHARE', 500_000),
        'runner_share' => (float) env('GAME_MILLION_RUNNER_SHARE', 50_000),
    ],

    /*
    |--------------------------------------------------------------------------
    | 2-Man Spin — always-on player matchmaking (fixed stake, 2 players).
    |--------------------------------------------------------------------------
    */
    'duel_enabled' => (bool) env('GAME_DUEL_ENABLED', true),
    'duel_entry_fee' => (float) env('GAME_DUEL_ENTRY_FEE', 1000),
    'duel_title' => env('GAME_DUEL_TITLE', '2-Players Game'),
    'duel_join_window_seconds' => (int) env('GAME_DUEL_JOIN_WINDOW_SECONDS', 600),
    'duel_pre_start_seconds' => (int) env('GAME_DUEL_PRE_START_SECONDS', 20),

];
