<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_plans', function (Blueprint $table) {

            $table->id();

            $table->integer('max_players')->unique();

            $table->unsignedTinyInteger('stages');

            $table->unsignedTinyInteger('houses');

            $table->unsignedInteger('winner_count');

            $table->unsignedInteger('runner_up_count')->default(0);

            $table->decimal('winner_percentage', 5, 2);

            $table->decimal('runner_percentage', 5, 2)->default(0);

            $table->decimal('platform_percentage', 5, 2);

            $table->unsignedSmallInteger('countdown_seconds')->default(10);

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_plans');
    }
};
