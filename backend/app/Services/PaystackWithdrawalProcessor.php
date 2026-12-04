<?php

namespace App\Services;

use App\Models\BankAccount;
use App\Models\Wallet;
use App\Models\Withdrawal;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class PaystackWithdrawalProcessor
{
    public function __construct(
        protected PaystackService $paystack,
        protected WithdrawalSettlementService $settlement,
    ) {}

    public function process(Withdrawal $withdrawal): void
    {
        if (! config('withdrawals.automation_enabled', true)) {
            return;
        }

        if (! $this->paystack->isConfigured()) {
            Log::warning('Paystack withdrawal skipped — secret key missing', [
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

            if (! $bank) {
                throw new RuntimeException('Bank account missing.');
            }

            $recipientCode = $this->ensureRecipient($bank);

            $reference = 'WDR_'.$withdrawal->reference;

            $transfer = $this->paystack->initiateTransfer(
                (int) round((float) $withdrawal->amount * 100),
                $recipientCode,
                $reference,
                'SpinLuck payout '.$withdrawal->reference,
            );

            $transferCode = $transfer['transfer_code'] ?? null;
            $status = strtolower((string) ($transfer['status'] ?? 'pending'));

            $withdrawal->update([
                'payout_gateway' => 'paystack',
                'paystack_transfer_code' => $transferCode,
            ]);

            if ($status === 'success') {
                $this->settlement->markPaid($withdrawal->fresh());

                return;
            }

            if (in_array($status, ['failed', 'reversed'], true)) {
                $this->settlement->markFailed(
                    $withdrawal->fresh(),
                    $transfer['gateway_response'] ?? 'Transfer failed at initiation.',
                );

                return;
            }

            // Paystack often returns pending/otp until the business owner approves via SMS OTP.
            Log::info('Paystack transfer awaiting completion', [
                'withdrawal_id' => $withdrawal->id,
                'transfer_code' => $transferCode,
                'paystack_status' => $status,
                'gateway_response' => $transfer['gateway_response'] ?? null,
            ]);
        } catch (\Throwable $e) {
            Log::error('Paystack withdrawal failed', [
                'withdrawal_id' => $withdrawal->id,
                'message' => $e->getMessage(),
            ]);

            $this->settlement->markFailed($withdrawal->fresh(), $e->getMessage());
        }
    }

    protected function ensureRecipient(BankAccount $bank): string
    {
        if ($bank->paystack_recipient_code) {
            return $bank->paystack_recipient_code;
        }

        if (! $bank->bank_code) {
            throw new RuntimeException('Bank account is not Paystack-verified. Remove and re-add it.');
        }

        $code = $this->paystack->createTransferRecipient(
            $bank->account_name,
            $bank->account_number,
            $bank->bank_code,
        );

        $bank->update(['paystack_recipient_code' => $code]);

        return $code;
    }
}
