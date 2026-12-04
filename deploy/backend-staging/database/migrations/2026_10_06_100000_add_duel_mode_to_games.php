<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_plans', function (Blueprint $table) {
            if (! Schema::hasColumn('game_plans', 'is_duel')) {
                $table->boolean('is_duel')->default(false)->after('countdown_seconds');
            }
        });

        Schema::table('games', function (Blueprint $table) {
            if (! Schema::hasColumn('games', 'is_duel')) {
                $table->boolean('is_duel')->default(false)->after('game_plan_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('games', function (Blueprint $table) {
            if (Schema::hasColumn('games', 'is_duel')) {
                $table->dropColumn('is_duel');
            }
        });

        Schema::table('game_plans', function (Blueprint $table) {
            if (Schema::hasColumn('game_plans', 'is_duel')) {
                $table->dropColumn('is_duel');
            }
        });
    }
};
