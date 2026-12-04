<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('deposits', function (Blueprint $table) {
            $table->decimal('provider_fee', 15, 2)->default(0)->after('amount');
            $table->decimal('charge_amount', 15, 2)->nullable()->after('provider_fee');
            $table->decimal('provider_fee_actual', 15, 2)->nullable()->after('charge_amount');
        });

        Schema::table('withdrawals', function (Blueprint $table) {
            $table->decimal('provider_fee', 15, 2)->default(0)->after('amount');
            $table->decimal('total_debit', 15, 2)->nullable()->after('provider_fee');
            $table->decimal('provider_fee_actual', 15, 2)->nullable()->after('total_debit');
        });

        DB::table('deposits')->whereNull('charge_amount')->update([
            'charge_amount' => DB::raw('amount'),
        ]);

        DB::table('withdrawals')->whereNull('total_debit')->update([
            'total_debit' => DB::raw('amount'),
        ]);
    }

    public function down(): void
    {
        Schema::table('deposits', function (Blueprint $table) {
            $table->dropColumn(['provider_fee', 'charge_amount', 'provider_fee_actual']);
        });

        Schema::table('withdrawals', function (Blueprint $table) {
            $table->dropColumn(['provider_fee', 'total_debit', 'provider_fee_actual']);
        });
    }
};
