<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_players', function (Blueprint $table) {

            $table->foreignId('current_house_id')
                ->nullable()
                ->after('house_choices')
                ->constrained('game_houses')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('game_players', function (Blueprint $table) {

            $table->dropConstrainedForeignId('current_house_id');
        });
    }
};
