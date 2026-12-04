<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            ALTER TABLE games
            MODIFY status ENUM(
                'waiting',
                'lobby_open',
                'countdown',
                'starting',
                'running',
                'completed',
                'cancelled'
            ) NOT NULL DEFAULT 'waiting'
        ");

        Schema::table('games', function (Blueprint $table) {
            if (! Schema::hasColumn('games', 'join_deadline_at')) {
                $table->timestamp('join_deadline_at')->nullable()->after('countdown_started_at');
            }

            if (! Schema::hasColumn('games', 'lobby_filled_at')) {
                $table->timestamp('lobby_filled_at')->nullable()->after('join_deadline_at');
            }

            if (! Schema::hasColumn('games', 'scheduled_draw_at')) {
                $table->timestamp('scheduled_draw_at')->nullable()->after('lobby_filled_at');
            }

            if (! Schema::hasColumn('games', 'pre_start_seconds')) {
                $table->unsignedSmallInteger('pre_start_seconds')->default(45)->after('scheduled_draw_at');
            }
        });

        DB::table('games')
            ->where('status', 'countdown')
            ->update(['status' => 'lobby_open']);
    }

    public function down(): void
    {
        Schema::table('games', function (Blueprint $table) {
            $columns = ['join_deadline_at', 'lobby_filled_at', 'scheduled_draw_at', 'pre_start_seconds'];

            foreach ($columns as $column) {
                if (Schema::hasColumn('games', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        DB::statement("
            ALTER TABLE games
            MODIFY status ENUM(
                'waiting',
                'countdown',
                'running',
                'completed',
                'cancelled'
            ) NOT NULL DEFAULT 'waiting'
        ");
    }
};
