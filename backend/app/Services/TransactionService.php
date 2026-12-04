<?php

namespace App\Services;

use App\Models\Transaction;
use Illuminate\Support\Str;

class TransactionService
{
    public static function create(
        int $userId,
        string $type,
        float $amount,
        string $status = 'completed',
        ?string $description = null
    ) {
        return Transaction::create([
            'user_id' => $userId,
            'type' => $type,
            'amount' => $amount,
            'reference' => strtoupper(Str::random(12)),
            'status' => $status,
            'description' => $description,
        ]);
    }
}
