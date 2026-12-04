<?php

namespace App\Services;

use App\Models\Deposit;
use App\Models\Transaction;
use App\Models\Wallet;
use Illuminate\Support\Facades\DB;

class DepositCreditingService
{
    public function __construct(
        protected UserNotificationService $userNotifications,
    ) {}

    /**
     * Idempotent deposit credit under row locks (safe for verify + webhook races).
     */
    public function creditOnce(Deposit $deposit, string $description): bool
    {
        $credited = DB::transaction(function () use ($deposit, $description) {
            $locked = Deposit::where('id', $deposit->id)->lockForUpdate()->first();

            if (! $locked || $locked->status === 'success') {
                return false;
            }

            $locked->update(['status' => 'success']);

            $wallet = Wallet::firstOrCreate(
                ['user_id' => $locked->user_id],
                ['balance' => 0, 'locked_balance' => 0]
            );

            $wallet = Wallet::where('id', $wallet->id)->lockForUpdate()->first();
            $wallet->increment('balance', $locked->amount);

            $exists = Transaction::where('reference', $locked->reference)
                ->where('type', 'deposit')
                ->exists();

            if (! $exists) {
                Transaction::create([
                    'user_id' => $locked->user_id,
                    'type' => 'deposit',
                    'amount' => $locked->amount,
                    'reference' => $locked->reference,
                    'status' => 'success',
                    'description' => $description,
                ]);
            }

            return true;
        });

        if ($credited) {
            $deposit->refresh();
            $user = $deposit->user;

            if ($user) {
                $this->userNotifications->depositSucceeded($user, $deposit);
            }
        }

        return $credited;
    }
}
