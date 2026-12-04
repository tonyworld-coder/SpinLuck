<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_plan_stages', function (Blueprint $table) {

            $table->id();

            $table->foreignId('game_plan_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->unsignedTinyInteger('stage');

            $table->unsignedTinyInteger('houses');

            $table->unsignedInteger('survivors');

            $table->timestamps();

            $table->unique([
                'game_plan_id',
                'stage'
            ]);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_plan_stages');
    }
};
