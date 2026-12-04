<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_rounds', function (Blueprint $table) {

            $table->id();

            $table->foreignId('game_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->unsignedTinyInteger('stage');

            $table->foreignId('game_house_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->integer('players_before');

            $table->integer('players_after');

            $table->timestamp('spun_at');

            $table->timestamps();

            $table->unique([
                'game_id',
                'stage'
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_rounds');
    }
};
