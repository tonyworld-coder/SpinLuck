<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deposit;
use App\Services\DepositCreditingService;
use App\Services\PalmPayDepositReconciler;
use App\Services\PalmPayService;
use App\Services\PaymentFeeService;
use App\Services\PaystackDepositVerifier;
use App\Services\PaystackService;
use App\Support\PalmPayDisplay;
use App\Support\PaymentGateways;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Support\Carbon;

class DepositController extends Controller
{
    protected function depositPaymentDeadline(): Carbon
    {
        $seconds = (int) config('palmpay.order_expire_seconds', 1800);

        return now()->addSeconds(max(60, $seconds));
    }

    public function cancel(Request $request)
    {
        $validated = $request->validate([
            'reference' => 'required|string|max:64',
        ]);

        $deposit = Deposit::query()
            ->where('reference', $validated['reference'])
            ->where('user_id', $request->user()->id)
            ->first();

        if (! $deposit) {
            return response()->json(['message' => 'Deposit not found.'], 404);
        }

        if ($deposit->status !== 'pending') {
            return response()->json([
                'message' => 'This deposit is no longer pending.',
                'deposit' => $deposit->fresh(),
            ], 422);
        }

        $failureReason = 'user_cancelled';
        if ($deposit->expires_at && $deposit->expires_at->isPast()) {
            $failureReason = 'expired';
        }

        $deposit->update([
            'status' => 'failed',
            'failure_reason' => $failureReason,
        ]);

        return response()->json([
            'message' => 'Deposit cancelled.',
            'deposit' => $deposit->fresh(),
        ]);
    }

    public function initialize(
        Request $request,
        PaystackService $paystack,
        PalmPayService $palmpay,
        PaymentFeeService $fees,
    ) {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:100',
            'gateway' => 'nullable|string|in:paystack,palmpay',
            'palmpay_method' => 'nullable|string|in:pay_wallet,bank_transfer',
        ]);

        $user = $request->user();
        $amount = (float) $validated['amount'];

        $allowed = PaymentGateways::depositGateways($paystack, $palmpay);
        $gateway = $validated['gateway'] ?? ($allowed[0] ?? 'paystack');

        if (! in_array($gateway, $allowed, true)) {
            return response()->json([
                'message' => 'This payment method is not available.',
            ], 422);
        }

        if ($gateway === 'palmpay') {
            $payInMethods = PaymentGateways::palmpayPayInMethods();

            if ($payInMethods === []) {
                return response()->json([
                    'message' => 'PalmPay pay-in is not configured.',
                ], 503);
            }

            $palmpayMethod = $validated['palmpay_method'] ?? $payInMethods[0];

            if (! in_array($palmpayMethod, $payInMethods, true)) {
                return response()->json([
                    'message' => 'This PalmPay payment option is not available.',
                ], 422);
            }

            $quote = $fees->depositQuote('palmpay', $palmpayMethod, $amount);
            $reference = 'PL'.strtoupper(Str::random(18));

            Deposit::create([
                'user_id' => $user->id,
                'amount' => $quote['net'],
                'provider_fee' => $quote['fee'],
                'charge_amount' => $quote['gross'],
                'reference' => $reference,
                'status' => 'pending',
                'expires_at' => $this->depositPaymentDeadline(),
                'gateway' => 'palmpay',
                'palmpay_method' => $palmpayMethod,
            ]);

            $frontend = rtrim((string) config('app.frontend_url'), '/');
            $amountKobo = (int) round($quote['gross'] * 100);
            $callbackUrl = $frontend.'/payment-success?gateway=palmpay&reference='.$reference;

            try {
                $order = $palmpay->createPayInOrder(
                    $reference,
                    $amountKobo,
                    $palmpay->payInNotifyUrl(),
                    $callbackUrl,
                    (string) $user->id,
                    $user->phone ?: null,
                    productType: $palmpayMethod,
                );

                $orderNo = $order['orderNo'] ?? null;

                if (
                    is_string($orderNo)
                    && $orderNo !== ''
                    && Schema::hasColumn('deposits', 'provider_order_ref')
                ) {
                    Deposit::where('reference', $reference)->update([
                        'provider_order_ref' => $orderNo,
                    ]);
                }
            } catch (\Throwable $e) {
                Log::error('PalmPay create order failed', [
                    'reference' => $reference,
                    'palmpay_method' => $palmpayMethod,
                    'message' => $e->getMessage(),
                ]);

                return response()->json([
                    'message' => 'Could not initialize PalmPay payment. Try again later.',
                ], 502);
            }

            $checkoutUrl = $order['checkoutUrl'] ?? null;
            $virtualAccountNumber = $order['payerVirtualAccNo'] ?? null;

            if ($palmpayMethod === 'pay_wallet' && ! $checkoutUrl) {
                return response()->json([
                    'message' => 'PalmPay did not return a checkout URL.',
                ], 502);
            }

            if ($palmpayMethod === 'bank_transfer' && ! $virtualAccountNumber && ! $checkoutUrl) {
                return response()->json([
                    'message' => 'PalmPay did not return transfer account details.',
                ], 502);
            }

            $payload = [
                'reference' => $reference,
                'orderNo' => $order['orderNo'] ?? null,
                'checkoutUrl' => $checkoutUrl,
            ];

            if ($palmpayMethod === 'bank_transfer') {
                $payload['virtualAccount'] = [
                    'bankName' => $order['payerBankName'] ?? null,
                    'accountName' => PalmPayDisplay::formatAccountName($order['payerAccountName'] ?? null),
                    'accountNumber' => $virtualAccountNumber,
                    'amount' => $quote['gross'],
                    'walletCredit' => $quote['net'],
                    'fee' => $quote['fee'],
                    'currency' => 'NGN',
                    'expiresInSeconds' => (int) config('palmpay.order_expire_seconds', 1800),
                ];
            }

            return response()->json([
                'gateway' => 'palmpay',
                'palmpay_method' => $palmpayMethod,
                'quote' => $quote,
                'data' => $payload,
            ]);
        }

        $reference = 'DEP_'.strtoupper(Str::random(12));

        Deposit::create([
            'user_id' => $user->id,
            'amount' => $amount,
            'provider_fee' => 0,
            'charge_amount' => $amount,
            'reference' => $reference,
            'status' => 'pending',
            'expires_at' => $this->depositPaymentDeadline(),
            'gateway' => 'paystack',
        ]);

        $response = Http::withToken(
            config('paystack.secret_key')
        )->post(
            config('paystack.payment_url').'/transaction/initialize',
            [
                'email' => $user->email,
                'amount' => (int) round($amount * 100),
                'reference' => $reference,
                'callback_url' => rtrim(config('app.frontend_url'), '/').'/payment-success',
            ]
        );

        return response()->json(array_merge(
            ['gateway' => 'paystack'],
            $response->json() ?? []
        ));
    }

    public function verify(
        Request $request,
        PalmPayDepositReconciler $palmpayReconciler,
        PaystackDepositVerifier $paystackVerifier,
    ) {
        $request->validate([
            'reference' => 'required|string',
        ]);

        $deposit = Deposit::where('reference', $request->reference)->first();

        if (! $deposit) {
            return response()->json([
                'message' => 'Deposit record not found',
            ], 404);
        }

        if ((int) $deposit->user_id !== (int) $request->user()->id) {
            return response()->json([
                'message' => 'This deposit does not belong to your account.',
            ], 403);
        }

        if ($deposit->gateway === 'palmpay') {
            $result = $palmpayReconciler->reconcileFromProvider(
                $deposit,
                'Wallet funding via PalmPay',
            );

            if ($result['ok']) {
                return response()->json([
                    'message' => $result['message'],
                    'credited' => $result['credited'],
                ]);
            }

            $httpStatus = ($result['pending'] ?? false) ? 422 : 422;

            return response()->json([
                'message' => $result['message'],
            ], $httpStatus);
        }

        try {
            $result = $paystackVerifier->verifyAndCredit($deposit);
        } catch (\Throwable $e) {
            Log::error('Paystack deposit verify failed', [
                'reference' => $deposit->reference,
                'message' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Could not complete wallet credit. Try again or contact support.',
            ], 500);
        }

        return response()->json([
            'message' => $result['message'],
        ], $result['http_status']);
    }

    public function webhook(Request $request, DepositCreditingService $crediting)
    {
        $payload = $request->getContent();
        $signature = $request->header('x-paystack-signature');
        $secret = config('paystack.secret_key');

        $computedSignature = hash_hmac('sha512', $payload, (string) $secret);

        if (! $signature || ! hash_equals($computedSignature, $signature)) {
            return response()->json([
                'message' => 'Invalid signature',
            ], 401);
        }

        $event = json_decode($payload, true);

        Log::info('PAYSTACK WEBHOOK', ['event' => $event['event'] ?? null]);

        if (($event['event'] ?? null) !== 'charge.success') {
            return response()->json([
                'message' => 'Ignored',
            ]);
        }

        $reference = $event['data']['reference'] ?? null;

        if (! $reference) {
            return response()->json([
                'message' => 'Missing reference',
            ], 422);
        }

        $deposit = Deposit::where('reference', $reference)->first();

        if (! $deposit) {
            return response()->json([
                'message' => 'Deposit not found',
            ], 404);
        }

        $paystackData = $event['data'] ?? [];

        if (! PaystackService::chargeAmountMatchesNaira((float) $deposit->amount, $paystackData)) {
            Log::warning('Paystack amount mismatch on webhook', [
                'reference' => $deposit->reference,
                'expected_kobo' => (int) round((float) $deposit->amount * 100),
                'paystack_kobo' => (int) ($paystackData['amount'] ?? 0),
                'requested_kobo' => $paystackData['requested_amount'] ?? null,
            ]);

            return response()->json([
                'message' => 'Payment amount does not match deposit.',
            ], 422);
        }

        $crediting->creditOnce($deposit, 'Wallet funding via Paystack webhook');

        return response()->json([
            'message' => 'Webhook processed',
        ]);
    }

}
