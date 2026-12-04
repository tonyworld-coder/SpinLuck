<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('games', function (Blueprint $table) {

            $table->id();

            $table->string('title');

            $table->decimal('entry_fee', 15, 2)->default(100);

            $table->integer('max_players');

            $table->integer('players_joined')->default(0);

            $table->integer('stages');

            $table->integer('current_stage')->default(1);

            $table->integer('houses');

            $table->integer('winner_count');

            $table->integer('runner_up_count')->default(0);

            $table->decimal('winner_percentage', 5, 2);

            $table->decimal('platform_percentage', 5, 2);

            $table->enum('status', [
                'waiting',
                'running',
                'completed',
                'cancelled'
            ])->default('waiting');

            $table->timestamp('starts_at')->nullable();

            $table->timestamp('ended_at')->nullable();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('games');
    }
};
