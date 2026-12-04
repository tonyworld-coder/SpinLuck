<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bank_accounts', function (Blueprint $table) {
            if (! Schema::hasColumn('bank_accounts', 'bank_code')) {
                $table->string('bank_code', 16)->nullable()->after('bank_name');
            }
            if (! Schema::hasColumn('bank_accounts', 'paystack_recipient_code')) {
                $table->string('paystack_recipient_code')->nullable()->after('account_number');
            }
        });

        Schema::table('withdrawals', function (Blueprint $table) {
            if (! Schema::hasColumn('withdrawals', 'paystack_transfer_code')) {
                $table->string('paystack_transfer_code')->nullable()->after('reference');
            }
            if (! Schema::hasColumn('withdrawals', 'failure_reason')) {
                $table->text('failure_reason')->nullable()->after('status');
            }
        });

        if (! $this->withdrawalStatusIncludes('processing')) {
            DB::statement("ALTER TABLE withdrawals MODIFY COLUMN status ENUM(
                'pending',
                'processing',
                'approved',
                'paid',
                'rejected',
                'failed'
            ) NOT NULL DEFAULT 'pending'");
        }
    }

    public function down(): void
    {
        Schema::table('bank_accounts', function (Blueprint $table) {
            if (Schema::hasColumn('bank_accounts', 'bank_code')) {
                $table->dropColumn('bank_code');
            }
            if (Schema::hasColumn('bank_accounts', 'paystack_recipient_code')) {
                $table->dropColumn('paystack_recipient_code');
            }
        });

        Schema::table('withdrawals', function (Blueprint $table) {
            if (Schema::hasColumn('withdrawals', 'paystack_transfer_code')) {
                $table->dropColumn('paystack_transfer_code');
            }
            if (Schema::hasColumn('withdrawals', 'failure_reason')) {
                $table->dropColumn('failure_reason');
            }
        });

        if ($this->withdrawalStatusIncludes('processing')) {
            DB::statement("ALTER TABLE withdrawals MODIFY COLUMN status ENUM(
                'pending',
                'approved',
                'rejected',
                'paid'
            ) NOT NULL DEFAULT 'pending'");
        }
    }

    private function withdrawalStatusIncludes(string $value): bool
    {
        $column = DB::selectOne(
            'SELECT COLUMN_TYPE FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND COLUMN_NAME = ?',
            ['withdrawals', 'status']
        );

        if (! $column || ! isset($column->COLUMN_TYPE)) {
            return false;
        }

        return str_contains(strtolower($column->COLUMN_TYPE), "'".$value."'");
    }
};
