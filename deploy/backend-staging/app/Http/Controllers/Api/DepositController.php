<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deposit;
use App\Services\DepositCreditingService;
use App\Services\PalmPayService;
use App\Services\PaystackService;
use App\Support\PaymentGateways;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class DepositController extends Controller
{
    public function initialize(
        Request $request,
        PaystackService $paystack,
        PalmPayService $palmpay,
    ) {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:100',
            'gateway' => 'nullable|string|in:paystack,palmpay',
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
            $reference = 'PL'.strtoupper(Str::random(18));

            Deposit::create([
                'user_id' => $user->id,
                'amount' => $amount,
                'reference' => $reference,
                'status' => 'pending',
                'gateway' => 'palmpay',
            ]);

            $frontend = rtrim((string) config('app.frontend_url'), '/');
            $amountKobo = (int) round($amount * 100);
            $callbackUrl = $frontend.'/payment-success?gateway=palmpay&reference='.$reference;

            try {
                $order = $palmpay->createPayInOrder(
                    $reference,
                    $amountKobo,
                    $palmpay->payInNotifyUrl(),
                    $callbackUrl,
                    (string) $user->id,
                    $user->phone ?: null,
                );
            } catch (\Throwable $e) {
                Log::error('PalmPay create order failed', [
                    'reference' => $reference,
                    'message' => $e->getMessage(),
                ]);

                return response()->json([
                    'message' => 'Could not initialize PalmPay checkout. Try again later.',
                ], 502);
            }

            $checkoutUrl = $order['checkoutUrl'] ?? null;

            if (! $checkoutUrl) {
                return response()->json([
                    'message' => 'PalmPay did not return a checkout URL.',
                ], 502);
            }

            return response()->json([
                'gateway' => 'palmpay',
                'data' => [
                    'reference' => $reference,
                    'checkoutUrl' => $checkoutUrl,
                    'orderNo' => $order['orderNo'] ?? null,
                ],
            ]);
        }

        $reference = 'DEP_'.strtoupper(Str::random(12));

        Deposit::create([
            'user_id' => $user->id,
            'amount' => $amount,
            'reference' => $reference,
            'status' => 'pending',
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
        DepositCreditingService $crediting,
        PalmPayService $palmpay,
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
            if (! $palmpay->isConfigured()) {
                return response()->json([
                    'message' => 'PalmPay is not configured.',
                ], 503);
            }

            try {
                $order = $palmpay->queryPayInOrder(orderId: $deposit->reference);
            } catch (\Throwable $e) {
                return response()->json([
                    'message' => 'Payment not confirmed yet. Try again shortly.',
                ], 422);
            }

            if ((int) ($order['orderStatus'] ?? 0) !== 2) {
                return response()->json([
                    'message' => 'Payment not successful',
                ], 422);
            }

            $paidKobo = (int) ($order['amount'] ?? 0);
            $expectedKobo = (int) round((float) $deposit->amount * 100);

            if ($paidKobo !== $expectedKobo) {
                Log::warning('PalmPay amount mismatch on verify', [
                    'reference' => $deposit->reference,
                    'expected_kobo' => $expectedKobo,
                    'paid_kobo' => $paidKobo,
                ]);

                return response()->json([
                    'message' => 'Payment amount does not match deposit.',
                ], 422);
            }

            $credited = $crediting->creditOnce($deposit, 'Wallet funding via PalmPay');

            return response()->json([
                'message' => $credited
                    ? 'Payment verified successfully'
                    : 'Deposit already verified',
            ]);
        }

        $response = Http::withToken(
            config('paystack.secret_key')
        )->get(
            config('paystack.payment_url')
                .'/transaction/verify/'
                .$request->reference
        );

        $result = $response->json();

        if (
            ! ($result['status'] ?? false)
            || ($result['data']['status'] ?? null) !== 'success'
        ) {
            return response()->json([
                'message' => 'Payment not successful',
            ], 422);
        }

        $paystackAmountKobo = (int) ($result['data']['amount'] ?? 0);
        $expectedKobo = (int) round(((float) $deposit->amount) * 100);

        if ($paystackAmountKobo !== $expectedKobo) {
            Log::warning('Paystack amount mismatch on verify', [
                'reference' => $deposit->reference,
                'expected_kobo' => $expectedKobo,
                'paystack_kobo' => $paystackAmountKobo,
            ]);

            return response()->json([
                'message' => 'Payment amount does not match deposit.',
            ], 422);
        }

        $credited = $crediting->creditOnce($deposit, 'Wallet funding via Paystack');

        return response()->json([
            'message' => $credited
                ? 'Payment verified successfully'
                : 'Deposit already verified',
        ]);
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

        $paystackAmountKobo = (int) ($event['data']['amount'] ?? 0);
        $expectedKobo = (int) round(((float) $deposit->amount) * 100);

        if ($paystackAmountKobo !== $expectedKobo) {
            Log::warning('Paystack amount mismatch on webhook', [
                'reference' => $deposit->reference,
                'expected_kobo' => $expectedKobo,
                'paystack_kobo' => $paystackAmountKobo,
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
