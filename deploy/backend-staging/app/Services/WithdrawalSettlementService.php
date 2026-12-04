<?php

namespace App\Services;

use App\Models\Wallet;
use App\Models\Withdrawal;
use Illuminate\Support\Facades\DB;

class WithdrawalSettlementService
{
    public function markPaid(Withdrawal $withdrawal): void
    {
        DB::transaction(function () use ($withdrawal) {
            $locked = Withdrawal::where('id', $withdrawal->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === 'paid') {
                return;
            }

            $wallet = Wallet::where('user_id', $locked->user_id)->lockForUpdate()->firstOrFail();
            $amount = (float) $locked->amount;

            $wallet->decrement('balance', $amount);
            $wallet->decrement('locked_balance', min((float) $wallet->locked_balance, $amount));

            $locked->update([
                'status' => 'paid',
                'failure_reason' => null,
            ]);

            $this->updateTransactionStatus($locked, 'success');
        });
    }

    public function markFailed(Withdrawal $withdrawal, ?string $reason = null): void
    {
        DB::transaction(function () use ($withdrawal, $reason) {
            $locked = Withdrawal::where('id', $withdrawal->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, ['paid', 'rejected', 'failed'], true)) {
                return;
            }

            $wallet = Wallet::where('user_id', $locked->user_id)->lockForUpdate()->firstOrFail();
            $amount = (float) $locked->amount;

            $wallet->decrement('locked_balance', min((float) $wallet->locked_balance, $amount));

            $locked->update([
                'status' => 'failed',
                'failure_reason' => $reason,
            ]);

            $this->updateTransactionStatus($locked, 'failed');
        });
    }

    public function markRejected(Withdrawal $withdrawal, ?string $reason = null): void
    {
        DB::transaction(function () use ($withdrawal, $reason) {
            $locked = Withdrawal::where('id', $withdrawal->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'pending') {
                throw new \RuntimeException('Only pending withdrawals can be rejected.');
            }

            $wallet = Wallet::where('user_id', $locked->user_id)->lockForUpdate()->firstOrFail();
            $amount = (float) $locked->amount;

            $wallet->decrement('locked_balance', min((float) $wallet->locked_balance, $amount));

            $locked->update([
                'status' => 'rejected',
                'failure_reason' => $reason,
            ]);

            $this->updateTransactionStatus($locked, 'failed');
        });
    }

    protected function updateTransactionStatus(Withdrawal $withdrawal, string $status): void
    {
        $withdrawal->user->transactions()
            ->where('type', 'withdrawal')
            ->where('description', 'like', '%'.$withdrawal->reference.'%')
            ->latest()
            ->first()
            ?->update(['status' => $status]);
    }
}
