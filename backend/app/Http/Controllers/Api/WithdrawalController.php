<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessPalmPayWithdrawalJob;
use App\Jobs\ProcessPaystackWithdrawalJob;
use App\Models\Wallet;
use App\Models\Withdrawal;
use App\Services\PalmPayService;
use App\Services\PaymentFeeService;
use App\Services\PaystackService;
use App\Services\TransactionService;
use App\Services\UserNotificationService;
use App\Services\WithdrawalFraudGuard;
use App\Support\PaymentGateways;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class WithdrawalController extends Controller
{
    public function index(Request $request)
    {
        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);

        return $request->user()
            ->withdrawals()
            ->with('bankAccount')
            ->latest()
            ->paginate($perPage);
    }

    public function store(
        Request $request,
        WithdrawalFraudGuard $fraudGuard,
        PaystackService $paystack,
        PalmPayService $palmpay,
        PaymentFeeService $fees,
    ) {
        $validated = $request->validate([
            'bank_account_id' => 'required|exists:bank_accounts,id',
            'amount' => 'required|numeric|min:100',
        ]);

        $user = $request->user();
        $netAmount = (float) $validated['amount'];

        try {
            $fraudGuard->assertCanWithdraw($user, $netAmount);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $payoutGateway = PaymentGateways::withdrawalGateway($paystack, $palmpay);

        if ($payoutGateway === 'palmpay' && ! $palmpay->isConfigured()) {
            return response()->json([
                'message' => 'Withdrawals are not available until payment settings are configured.',
            ], 503);
        }

        if ($payoutGateway === 'paystack' && ! $paystack->isConfigured()) {
            return response()->json([
                'message' => 'Withdrawals are not available until payment settings are configured.',
            ], 503);
        }

        $bankAccountPreview = $user->bankAccounts()
            ->where('id', $validated['bank_account_id'])
            ->first();

        $quote = $fees->withdrawalQuote($payoutGateway, $netAmount, $bankAccountPreview);
        $totalDebit = $quote['total_debit'];
        $providerFee = $quote['fee'];

        try {
            $withdrawal = DB::transaction(function () use (
                $user,
                $validated,
                $netAmount,
                $totalDebit,
                $providerFee,
                $payoutGateway,
            ) {
                if (
                    $user->withdrawals()
                        ->whereIn('status', ['pending', 'processing'])
                        ->lockForUpdate()
                        ->exists()
                ) {
                    throw new RuntimeException('You already have a withdrawal in progress.');
                }

                $bankAccount = $user->bankAccounts()
                    ->where('id', $validated['bank_account_id'])
                    ->first();

                if (! $bankAccount) {
                    throw new RuntimeException('Invalid bank account selected.');
                }

                if (! $bankAccount->verified_at) {
                    throw new RuntimeException(
                        'This bank account is not verified. Remove it and add it again.'
                    );
                }

                if ($payoutGateway === 'paystack' && ! $bankAccount->paystack_recipient_code) {
                    throw new RuntimeException(
                        'This bank account is not verified for Paystack payouts. Remove it and add it again.'
                    );
                }

                $wallet = Wallet::firstOrCreate(
                    ['user_id' => $user->id],
                    ['balance' => 0, 'locked_balance' => 0]
                );

                $wallet = Wallet::where('id', $wallet->id)->lockForUpdate()->firstOrFail();

                if ($wallet->availableBalance() < $totalDebit) {
                    throw new RuntimeException(
                        $providerFee > 0
                            ? 'Insufficient wallet balance (amount + ₦'.number_format($providerFee).' processing fee).'
                            : 'Insufficient wallet balance'
                    );
                }

                $wallet->increment('locked_balance', $totalDebit);

                $withdrawal = Withdrawal::create([
                    'user_id' => $user->id,
                    'bank_account_id' => $validated['bank_account_id'],
                    'amount' => $netAmount,
                    'provider_fee' => $providerFee,
                    'total_debit' => $totalDebit,
                    'reference' => strtoupper(Str::random(12)),
                    'payout_gateway' => $payoutGateway,
                    'status' => 'pending',
                ]);

                $feeNote = $providerFee > 0
                    ? ' (₦'.number_format($netAmount).' to bank + ₦'.number_format($providerFee).' fee)'
                    : '';

                TransactionService::create(
                    $user->id,
                    'withdrawal',
                    $totalDebit,
                    'pending',
                    'Withdrawal request submitted'.$feeNote.' — ref '.$withdrawal->reference
                );

                return $withdrawal;
            });
        } catch (RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }

        if (config('withdrawals.automation_enabled', true)) {
            if ($payoutGateway === 'palmpay') {
                ProcessPalmPayWithdrawalJob::dispatch($withdrawal->id);
            } else {
                ProcessPaystackWithdrawalJob::dispatch($withdrawal->id);
            }
        }

        app(UserNotificationService::class)->withdrawalSubmitted($user, $withdrawal);

        $processorLabel = match ($payoutGateway) {
            'palmpay' => 'PalmPay',
            default => 'Paystack',
        };

        return response()->json([
            'message' => config('withdrawals.automation_enabled', true)
                ? 'Withdrawal submitted — '.$processorLabel.' is processing your payout.'
                : 'Withdrawal request submitted',
            'withdrawal' => $withdrawal,
            'quote' => $quote,
        ]);
    }
}
