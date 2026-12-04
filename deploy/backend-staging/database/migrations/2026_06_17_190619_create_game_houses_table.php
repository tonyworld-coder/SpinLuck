<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_houses', function (Blueprint $table) {

            $table->id();

            $table->foreignId('game_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->unsignedTinyInteger('house_number');

            $table->string('house_name');

            $table->string('color');

            $table->unsignedInteger('max_players');

            $table->unsignedInteger('current_players')
                ->default(0);

            $table->enum('status', [
                'open',
                'full',
                'closed'
            ])->default('open');

            $table->timestamps();

            $table->unique([
                'game_id',
                'house_number'
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_houses');
    }
};
