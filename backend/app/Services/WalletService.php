<?php

namespace App\Services;

use App\Models\Transaction;
use App\Models\Wallet;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WalletService
{
    public static function getOrCreate(int $userId): Wallet
    {
        return Wallet::firstOrCreate(
            ['user_id' => $userId],
            ['balance' => 0, 'locked_balance' => 0]
        );
    }

    public static function credit(
        int $userId,
        float $amount,
        string $type,
        string $description,
        string $status = 'success'
    ): Transaction {
        return DB::transaction(function () use ($userId, $amount, $type, $description, $status) {
            static::getOrCreate($userId);

            $wallet = Wallet::where('user_id', $userId)->lockForUpdate()->firstOrFail();
            $wallet->increment('balance', $amount);

            return Transaction::create([
                'user_id' => $userId,
                'type' => $type,
                'amount' => $amount,
                'reference' => strtoupper($type) . '_' . strtoupper(Str::random(10)),
                'status' => $status,
                'description' => $description,
            ]);
        });
    }

    public static function debit(
        int $userId,
        float $amount,
        string $type,
        string $description,
        string $status = 'success'
    ): Transaction {
        return DB::transaction(function () use ($userId, $amount, $type, $description, $status) {
            static::getOrCreate($userId);

            $wallet = Wallet::where('user_id', $userId)->lockForUpdate()->firstOrFail();

            if ($wallet->availableBalance() < $amount) {
                throw new \RuntimeException('Insufficient wallet balance.');
            }

            $wallet->decrement('balance', $amount);

            return Transaction::create([
                'user_id' => $userId,
                'type' => $type,
                'amount' => $amount,
                'reference' => strtoupper($type) . '_' . strtoupper(Str::random(10)),
                'status' => $status,
                'description' => $description,
            ]);
        });
    }

    public static function lock(int $userId, float $amount): void
    {
        DB::transaction(function () use ($userId, $amount) {
            $wallet = Wallet::where('user_id', $userId)->lockForUpdate()->firstOrFail();

            if ($wallet->availableBalance() < $amount) {
                throw new \RuntimeException('Insufficient available balance.');
            }

            $wallet->increment('locked_balance', $amount);
        });
    }

    public static function unlock(int $userId, float $amount): void
    {
        DB::transaction(function () use ($userId, $amount) {
            $wallet = Wallet::where('user_id', $userId)->lockForUpdate()->firstOrFail();
            $unlock = min((float) $wallet->locked_balance, $amount);
            $wallet->decrement('locked_balance', $unlock);
        });
    }

    public static function lockAndDebit(int $userId, float $amount, string $type, string $description): Transaction
    {
        return static::debit($userId, $amount, $type, $description);
    }
}
