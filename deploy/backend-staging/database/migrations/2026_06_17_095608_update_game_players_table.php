<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_players', function (Blueprint $table) {

            $table->dropColumn([
                'stage1_house',
                'stage2_house',
                'stage3_house',
                'stage4_house',
            ]);

            $table->json('house_choices')->after('user_id');
        });
    }

    public function down(): void
    {
        Schema::table('game_players', function (Blueprint $table) {

            $table->dropColumn('house_choices');

            $table->unsignedTinyInteger('stage1_house');
            $table->unsignedTinyInteger('stage2_house')->nullable();
            $table->unsignedTinyInteger('stage3_house')->nullable();
            $table->unsignedTinyInteger('stage4_house')->nullable();
        });
    }
};
