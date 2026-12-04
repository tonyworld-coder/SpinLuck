<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('game_plans')
            ->where('is_duel', false)
            ->whereIn('max_players', [10, 20, 50, 100])
            ->update([
                'winner_percentage' => 90,
                'runner_percentage' => 0,
                'platform_percentage' => 10,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        DB::table('game_plans')
            ->where('is_duel', false)
            ->whereIn('max_players', [10, 20, 50, 100])
            ->update([
                'winner_percentage' => 80,
                'runner_percentage' => 0,
                'platform_percentage' => 20,
                'updated_at' => now(),
            ]);
    }
};
