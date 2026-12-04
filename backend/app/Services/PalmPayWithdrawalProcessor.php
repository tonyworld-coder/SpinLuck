<?php

namespace App\Services;

use App\Models\Wallet;
use App\Models\Withdrawal;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class PalmPayWithdrawalProcessor
{
    public function __construct(
        protected PalmPayService $palmpay,
        protected WithdrawalSettlementService $settlement,
    ) {}

    public function process(Withdrawal $withdrawal): void
    {
        if (! config('withdrawals.automation_enabled', true)) {
            return;
        }

        if (! $this->palmpay->isConfigured()) {
            Log::warning('PalmPay withdrawal skipped — not configured', [
                'withdrawal_id' => $withdrawal->id,
            ]);

            return;
        }

        DB::transaction(function () use ($withdrawal) {
            $locked = Withdrawal::where('id', $withdrawal->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->status, ['pending', 'failed'], true)) {
                return;
            }

            if ($locked->status === 'failed') {
                $wallet = Wallet::where('user_id', $locked->user_id)->lockForUpdate()->firstOrFail();
                $debit = $locked->walletDebitAmount();

                if ($wallet->availableBalance() < $debit) {
                    throw new RuntimeException('Insufficient balance to retry withdrawal.');
                }

                $wallet->increment('locked_balance', $debit);
                $locked->update(['status' => 'pending', 'failure_reason' => null]);
            }

            $locked->update(['status' => 'processing']);
        });

        $withdrawal->refresh();

        try {
            $bank = $withdrawal->bankAccount;

            if (! $bank || ! $bank->bank_code) {
                throw new RuntimeException('Bank account missing or not verified.');
            }

            $payeeBankCode = $this->palmpay->payoutBankCodeForAccount($bank);

            $orderId = 'WDR_'.$withdrawal->reference;
            $amountKobo = (int) round((float) $withdrawal->amount * 100);

            $result = $this->palmpay->initiatePayout(
                $orderId,
                $amountKobo,
                $payeeBankCode,
                $bank->account_number,
                $this->palmpay->payoutNotifyUrl(),
                $bank->account_name,
                'SpinLuck payout '.$withdrawal->reference,
            );

            $orderNo = $result['orderNo'] ?? null;
            $orderStatus = (int) ($result['orderStatus'] ?? 0);

            $updates = [
                'payout_gateway' => 'palmpay',
                'provider_transfer_ref' => $orderNo ?: ($result['sessionId'] ?? null),
            ];

            $feeBlock = $result['fee'] ?? null;

            if (is_array($feeBlock) && (float) ($feeBlock['fee'] ?? 0) > 0) {
                $updates['provider_fee_actual'] = round((float) $feeBlock['fee'] / 100, 2);
            }

            $withdrawal->update($updates);

            if ($orderStatus === 2) {
                $this->settlement->markPaid($withdrawal->fresh());

                return;
            }

            if (in_array($orderStatus, [3, 4], true)) {
                $this->settlement->markFailed(
                    $withdrawal->fresh(),
                    (string) ($result['message'] ?? $result['errorMsg'] ?? 'PalmPay payout failed.'),
                );

                return;
            }

            if ($orderNo || $orderId) {
                $polled = $this->palmpay->queryPayout(orderId: $orderId, orderNo: $orderNo);
                $polledStatus = (int) ($polled['orderStatus'] ?? 0);

                if ($polledStatus === 2) {
                    $this->settlement->markPaid($withdrawal->fresh());

                    return;
                }

                if (in_array($polledStatus, [3, 4], true)) {
                    $this->settlement->markFailed(
                        $withdrawal->fresh(),
                        (string) ($polled['message'] ?? $polled['errorMsg'] ?? 'PalmPay payout failed.'),
                    );
                }
            }
        } catch (\Throwable $e) {
            Log::error('PalmPay withdrawal failed', [
                'withdrawal_id' => $withdrawal->id,
                'message' => $e->getMessage(),
            ]);

            $this->settlement->markFailed($withdrawal->fresh(), $e->getMessage());
        }
    }
}
