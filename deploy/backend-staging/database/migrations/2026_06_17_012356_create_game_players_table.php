<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_players', function (Blueprint $table) {

            $table->id();

            $table->foreignId('game_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->foreignId('user_id')
                ->constrained()
                ->cascadeOnDelete();

            // House selected for Stage 1
            $table->unsignedTinyInteger('stage1_house');

            // Stage 2
            $table->unsignedTinyInteger('stage2_house')->nullable();

            // Stage 3
            $table->unsignedTinyInteger('stage3_house')->nullable();

            // Stage 4
            $table->unsignedTinyInteger('stage4_house')->nullable();

            // eliminated / runner_up / winner
            $table->enum('result', [
                'playing',
                'eliminated',
                'runner_up',
                'winner'
            ])->default('playing');

            $table->timestamps();

            $table->unique([
                'game_id',
                'user_id'
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_players');
    }
};
