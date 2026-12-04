<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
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

    public function down(): void
    {
        DB::statement("
            ALTER TABLE games
            MODIFY status ENUM(
                'waiting',
                'running',
                'completed',
                'cancelled'
            ) NOT NULL DEFAULT 'waiting'
        ");
    }
};
