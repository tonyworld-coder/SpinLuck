<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Withdrawal extends Model
{
    protected $fillable = [
        'user_id',
        'bank_account_id',
        'amount',
        'provider_fee',
        'total_debit',
        'provider_fee_actual',
        'reference',
        'payout_gateway',
        'paystack_transfer_code',
        'provider_transfer_ref',
        'status',
        'failure_reason',
    ];

    public function walletDebitAmount(): float
    {
        $total = $this->total_debit;

        if ($total !== null && (float) $total > 0) {
            return (float) $total;
        }

        return (float) $this->amount;
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function bankAccount()
    {
        return $this->belongsTo(BankAccount::class);
    }
}
