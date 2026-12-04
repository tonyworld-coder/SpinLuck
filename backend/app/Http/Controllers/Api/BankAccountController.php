<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BankAccount;
use App\Services\PalmPayService;
use App\Services\PaystackService;
use App\Services\WithdrawalFraudGuard;
use App\Support\PaymentGateways;
use Illuminate\Http\Request;
use RuntimeException;

class BankAccountController extends Controller
{
    public function index(Request $request)
    {
        return $request->user()
            ->bankAccounts()
            ->latest()
            ->get();
    }

    public function store(
        Request $request,
        PaystackService $paystack,
        PalmPayService $palmpay,
        WithdrawalFraudGuard $fraudGuard,
    ) {
        $validated = $request->validate([
            'bank_code' => 'required|string|max:16',
            'bank_name' => 'required|string|max:255',
            'account_number' => [
                'required',
                'digits:10',
                'unique:bank_accounts,account_number',
            ],
        ]);

        $user = $request->user();
        $verificationGateway = PaymentGateways::bankVerificationGateway($paystack, $palmpay);
        $payoutGateway = PaymentGateways::withdrawalGateway($paystack, $palmpay);
        $storedBankCode = $validated['bank_code'];

        if ($payoutGateway === 'palmpay' && $palmpay->isConfigured()) {
            try {
                $resolveBankCode = $palmpay->paystackBankCodeForPalmpaySelection(
                    $validated['bank_code'],
                    $validated['bank_name'],
                );
            } catch (RuntimeException $e) {
                return response()->json([
                    'message' => $e->getMessage(),
                ], 422);
            }

            $storedBankCode = $validated['bank_code'];
            $validated['bank_code'] = $resolveBankCode;
        }

        if ($verificationGateway === 'paystack') {
            if (! $paystack->isConfigured()) {
                return response()->json([
                    'message' => 'Bank verification is temporarily unavailable. Try again later.',
                ], 503);
            }

            try {
                $resolved = $paystack->resolveAccount(
                    $validated['account_number'],
                    $validated['bank_code'],
                );
            } catch (RuntimeException $e) {
                return response()->json([
                    'message' => $e->getMessage(),
                ], 422);
            }

            $accountName = $resolved['account_name'] ?? null;

            if (! $accountName) {
                return response()->json([
                    'message' => 'Could not resolve this bank account.',
                ], 422);
            }

            try {
                $fraudGuard->assertBankNameMatchesUser($user, $accountName);
            } catch (RuntimeException $e) {
                return response()->json([
                    'message' => $e->getMessage(),
                    'error_code' => 'bank_name_mismatch',
                    'profile_name' => $user->name,
                    'bank_account_name' => $accountName,
                ], 422);
            }

            $recipientCode = null;

            if (PaymentGateways::withdrawalGateway($paystack, $palmpay) === 'paystack') {
                try {
                    $recipientCode = $paystack->createTransferRecipient(
                        $accountName,
                        $validated['account_number'],
                        $validated['bank_code'],
                    );
                } catch (RuntimeException $e) {
                    return response()->json([
                        'message' => $e->getMessage(),
                    ], 422);
                }
            }

            $account = BankAccount::create([
                'user_id' => $user->id,
                'bank_name' => $validated['bank_name'],
                'bank_code' => $payoutGateway === 'palmpay' ? $storedBankCode : $validated['bank_code'],
                'account_name' => $accountName,
                'account_number' => $validated['account_number'],
                'paystack_recipient_code' => $recipientCode,
                'verified_at' => now(),
            ]);

            return response()->json([
                'message' => 'Bank account verified and saved',
                'account' => $account,
            ]);
        }

        return response()->json([
            'message' => 'Bank verification is temporarily unavailable. Try again later.',
        ], 503);
    }

    public function destroy(Request $request, BankAccount $bankAccount)
    {
        if ((int) $bankAccount->user_id !== (int) $request->user()->id) {
            return response()->json(['message' => 'Not allowed.'], 403);
        }

        $pending = $request->user()
            ->withdrawals()
            ->where('bank_account_id', $bankAccount->id)
            ->whereIn('status', ['pending', 'processing'])
            ->exists();

        if ($pending) {
            return response()->json([
                'message' => 'Cannot delete a bank account with an active withdrawal.',
            ], 422);
        }

        $bankAccount->delete();

        return response()->json([
            'message' => 'Bank account removed',
        ]);
    }
}
