<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            ALTER TABLE game_entries
            MODIFY status ENUM(
                'active',
                'eliminated',
                'runner_up',
                'winner',
                'refunded'
            ) NOT NULL DEFAULT 'active'
        ");
    }

    public function down(): void
    {
        DB::statement("
            ALTER TABLE game_entries
            MODIFY status ENUM(
                'active',
                'eliminated',
                'runner_up',
                'winner'
            ) NOT NULL DEFAULT 'active'
        ");
    }
};
