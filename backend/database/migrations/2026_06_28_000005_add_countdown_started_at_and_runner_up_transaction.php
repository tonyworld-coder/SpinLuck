<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('games', function (Blueprint $table) {
            if (! Schema::hasColumn('games', 'countdown_started_at')) {
                $table->timestamp('countdown_started_at')->nullable()->after('countdown_seconds');
            }
        });

        DB::statement(
            "ALTER TABLE transactions MODIFY COLUMN type ENUM(
                'deposit',
                'withdrawal',
                'game_entry',
                'winning',
                'runner_up',
                'bonus',
                'refund'
            ) NOT NULL"
        );
    }

    public function down(): void
    {
        Schema::table('games', function (Blueprint $table) {
            if (Schema::hasColumn('games', 'countdown_started_at')) {
                $table->dropColumn('countdown_started_at');
            }
        });

        DB::statement(
            "ALTER TABLE transactions MODIFY COLUMN type ENUM(
                'deposit',
                'withdrawal',
                'game_entry',
                'winning',
                'bonus',
                'refund'
            ) NOT NULL"
        );
    }
};
