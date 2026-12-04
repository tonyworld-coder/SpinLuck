<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_journeys', function (Blueprint $table) {

            // Remove old house column
            $table->dropColumn('house');

            // Add relationship to game_houses
            $table->foreignId('game_house_id')
                ->after('stage')
                ->constrained()
                ->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('game_journeys', function (Blueprint $table) {

            $table->dropForeign(['game_house_id']);

            $table->dropColumn('game_house_id');

            $table->string('house');
        });
    }
};
