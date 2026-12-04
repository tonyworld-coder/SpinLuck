<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('games', function (Blueprint $table) {
            if (! Schema::hasColumn('games', 'winner_count')) {
                $table->unsignedInteger('winner_count')
                    ->default(1)
                    ->after('houses');
            }

            if (! Schema::hasColumn('games', 'runner_up_count')) {
                $table->unsignedInteger('runner_up_count')
                    ->default(0)
                    ->after('winner_count');
            }
        });
    }

    public function down(): void
    {
        Schema::table('games', function (Blueprint $table) {
            if (Schema::hasColumn('games', 'runner_up_count')) {
                $table->dropColumn('runner_up_count');
            }

            if (Schema::hasColumn('games', 'winner_count')) {
                $table->dropColumn('winner_count');
            }
        });
    }
};
