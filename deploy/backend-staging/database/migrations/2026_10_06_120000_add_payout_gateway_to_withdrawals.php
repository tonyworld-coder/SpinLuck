<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('withdrawals', function (Blueprint $table) {
            if (! Schema::hasColumn('withdrawals', 'payout_gateway')) {
                $table->string('payout_gateway', 32)->nullable()->after('reference');
            }

            if (! Schema::hasColumn('withdrawals', 'provider_transfer_ref')) {
                $table->string('provider_transfer_ref', 128)->nullable()->after('paystack_transfer_code');
            }
        });
    }

    public function down(): void
    {
        Schema::table('withdrawals', function (Blueprint $table) {
            if (Schema::hasColumn('withdrawals', 'payout_gateway')) {
                $table->dropColumn('payout_gateway');
            }

            if (Schema::hasColumn('withdrawals', 'provider_transfer_ref')) {
                $table->dropColumn('provider_transfer_ref');
            }
        });
    }
};
