<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PalmPayService;
use App\Services\PaymentFeeService;
use App\Services\PaystackService;
use App\Support\PaymentGateways;
use Illuminate\Http\Request;

class PaymentQuoteController extends Controller
{
    public function show(
        Request $request,
        PaymentFeeService $fees,
        PaystackService $paystack,
        PalmPayService $palmpay,
    ) {
        $validated = $request->validate([
            'type' => 'required|string|in:deposit,withdrawal',
            'amount' => 'required|numeric|min:1',
            'gateway' => 'nullable|string|in:paystack,palmpay',
            'palmpay_method' => 'nullable|string|in:pay_wallet,bank_transfer',
            'bank_account_id' => 'nullable|integer|exists:bank_accounts,id',
        ]);

        $type = $validated['type'];
        $amount = (float) $validated['amount'];

        if ($type === 'deposit') {
            $gateway = $validated['gateway'] ?? 'paystack';
            $method = $validated['palmpay_method'] ?? null;

            if ($gateway === 'palmpay' && ! in_array('palmpay', PaymentGateways::depositGateways($paystack, $palmpay), true)) {
                return response()->json(['message' => 'PalmPay deposits are not enabled.'], 422);
            }

            return response()->json([
                'type' => 'deposit',
                'gateway' => $gateway,
                'quote' => $fees->depositQuote($gateway, $method, $amount),
            ]);
        }

        $payoutGateway = PaymentGateways::withdrawalGateway($paystack, $palmpay);
        $bankAccount = null;

        if (! empty($validated['bank_account_id'])) {
            $bankAccount = $request->user()
                ->bankAccounts()
                ->where('id', $validated['bank_account_id'])
                ->first();

            if (! $bankAccount) {
                return response()->json(['message' => 'Invalid bank account.'], 422);
            }
        }

        return response()->json([
            'type' => 'withdrawal',
            'gateway' => $payoutGateway,
            'quote' => $fees->withdrawalQuote($payoutGateway, $amount, $bankAccount),
        ]);
    }
}
