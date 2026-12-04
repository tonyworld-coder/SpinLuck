<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_plan_stages', function (Blueprint $table) {
            if (! Schema::hasColumn('game_plan_stages', 'players_per_house')) {
                $table->unsignedInteger('players_per_house')
                    ->default(1)
                    ->after('survivors');
            }
        });
    }

    public function down(): void
    {
        Schema::table('game_plan_stages', function (Blueprint $table) {
            if (Schema::hasColumn('game_plan_stages', 'players_per_house')) {
                $table->dropColumn('players_per_house');
            }
        });
    }
};
