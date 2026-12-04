<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('games', function (Blueprint $table) {
            if (! Schema::hasColumn('games', 'game_plan_id')) {
                $table->foreignId('game_plan_id')
                    ->nullable()
                    ->after('id')
                    ->constrained('game_plans')
                    ->nullOnDelete();
            }

            if (! Schema::hasColumn('games', 'runner_percentage')) {
                $table->decimal('runner_percentage', 5, 2)
                    ->default(0)
                    ->after('winner_percentage');
            }
        });

        Schema::table('wallets', function (Blueprint $table) {
            if (! Schema::hasColumn('wallets', 'locked_balance')) {
                $table->decimal('locked_balance', 15, 2)
                    ->default(0)
                    ->after('balance');
            }
        });
    }

    public function down(): void
    {
        Schema::table('games', function (Blueprint $table) {
            if (Schema::hasColumn('games', 'game_plan_id')) {
                $table->dropConstrainedForeignId('game_plan_id');
            }

            if (Schema::hasColumn('games', 'runner_percentage')) {
                $table->dropColumn('runner_percentage');
            }
        });

        Schema::table('wallets', function (Blueprint $table) {
            if (Schema::hasColumn('wallets', 'locked_balance')) {
                $table->dropColumn('locked_balance');
            }
        });
    }
};
