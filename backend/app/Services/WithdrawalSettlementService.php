<?php

namespace App\Services;

use App\Models\Wallet;
use App\Models\Withdrawal;
use Illuminate\Support\Facades\DB;

class WithdrawalSettlementService
{
    public function __construct(
        protected UserNotificationService $userNotifications,
    ) {}

    public function markPaid(Withdrawal $withdrawal): void
    {
        $notify = false;

        DB::transaction(function () use ($withdrawal, &$notify) {
            $locked = Withdrawal::where('id', $withdrawal->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === 'paid') {
                return;
            }

            $notify = true;

            $wallet = Wallet::where('user_id', $locked->user_id)->lockForUpdate()->firstOrFail();
            $debit = $locked->walletDebitAmount();

            $wallet->decrement('balance', $debit);
            $wallet->decrement('locked_balance', min((float) $wallet->locked_balance, $debit));

            $locked->update([
                'status' => 'paid',
                'failure_reason' => null,
            ]);

            $this->updateTransactionStatus($locked, 'success');
        });

        if ($notify) {
            $withdrawal->refresh();
            $this->userNotifications->withdrawalPaid($withdrawal->user, $withdrawal);
        }
    }

    public function markFailed(Withdrawal $withdrawal, ?string $reason = null): void
    {
        $notify = false;

        DB::transaction(function () use ($withdrawal, $reason, &$notify) {
            $locked = Withdrawal::where('id', $withdrawal->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, ['paid', 'rejected', 'failed'], true)) {
                return;
            }

            $notify = true;

            $wallet = Wallet::where('user_id', $locked->user_id)->lockForUpdate()->firstOrFail();
            $debit = $locked->walletDebitAmount();

            $wallet->decrement('locked_balance', min((float) $wallet->locked_balance, $debit));

            $locked->update([
                'status' => 'failed',
                'failure_reason' => $reason,
            ]);

            $this->updateTransactionStatus($locked, 'failed');
        });

        if ($notify) {
            $withdrawal->refresh();
            $this->userNotifications->withdrawalFailed($withdrawal->user, $withdrawal, $reason);
        }
    }

    public function markRejected(Withdrawal $withdrawal, ?string $reason = null): void
    {
        $notify = false;

        DB::transaction(function () use ($withdrawal, $reason, &$notify) {
            $locked = Withdrawal::where('id', $withdrawal->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'pending') {
                throw new \RuntimeException('Only pending withdrawals can be rejected.');
            }

            $notify = true;

            $wallet = Wallet::where('user_id', $locked->user_id)->lockForUpdate()->firstOrFail();
            $debit = $locked->walletDebitAmount();

            $wallet->decrement('locked_balance', min((float) $wallet->locked_balance, $debit));

            $locked->update([
                'status' => 'rejected',
                'failure_reason' => $reason,
            ]);

            $this->updateTransactionStatus($locked, 'failed');
        });

        if ($notify) {
            $withdrawal->refresh();
            $this->userNotifications->withdrawalRejected($withdrawal->user, $withdrawal, $reason);
        }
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
