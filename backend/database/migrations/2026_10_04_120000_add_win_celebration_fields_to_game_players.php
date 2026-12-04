<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_players', function (Blueprint $table) {
            $table->decimal('payout_amount', 14, 2)->nullable()->after('result');
            $table->timestamp('celebration_dismissed_at')->nullable()->after('payout_amount');
        });
    }

    public function down(): void
    {
        Schema::table('game_players', function (Blueprint $table) {
            $table->dropColumn(['payout_amount', 'celebration_dismissed_at']);
        });
    }
};
