<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_journeys', function (Blueprint $table) {

            $table->id();

            $table->foreignId('game_entry_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->unsignedTinyInteger('stage');

            $table->string('house');

            $table->timestamps();

            $table->unique([
                'game_entry_id',
                'stage'
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_journeys');
    }
};
