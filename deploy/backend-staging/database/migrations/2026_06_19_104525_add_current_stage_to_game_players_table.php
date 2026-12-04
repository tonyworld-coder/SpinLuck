<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_players', function (Blueprint $table) {

            $table->unsignedTinyInteger('current_stage')
                ->default(1)
                ->after('current_house_id');
        });
    }

    public function down(): void
    {
        Schema::table('game_players', function (Blueprint $table) {

            $table->dropColumn('current_stage');
        });
    }
};
