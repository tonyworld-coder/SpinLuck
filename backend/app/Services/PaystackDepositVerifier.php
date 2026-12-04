<?php

namespace App\Services;

use App\Models\Deposit;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class PaystackDepositVerifier
{
    public function __construct(
        protected DepositCreditingService $crediting,
    ) {}

    /**
     * @return array{ok: bool, http_status: int, message: string, credited: bool}
     */
    public function verifyAndCredit(Deposit $deposit): array
    {
        $secret = (string) config('paystack.secret_key');
        $baseUrl = rtrim((string) config('paystack.payment_url'), '/');

        if ($secret === '' || $baseUrl === '') {
            Log::error('Paystack verify skipped: missing secret or payment_url', [
                'reference' => $deposit->reference,
                'has_secret' => $secret !== '',
                'has_payment_url' => $baseUrl !== '',
            ]);

            return [
                'ok' => false,
                'http_status' => 503,
                'message' => 'Payment gateway is not configured on the server. Contact support.',
                'credited' => false,
            ];
        }

        try {
            $response = Http::withToken($secret)
                ->acceptJson()
                ->timeout(45)
                ->get($baseUrl.'/transaction/verify/'.$deposit->reference);
        } catch (Throwable $e) {
            Log::error('Paystack verify HTTP failed', [
                'reference' => $deposit->reference,
                'message' => $e->getMessage(),
            ]);

            return [
                'ok' => false,
                'http_status' => 502,
                'message' => 'Could not reach Paystack. Try again in a minute.',
                'credited' => false,
            ];
        }

        return $this->processVerifyResponse($deposit, $response);
    }

    /**
     * @return array{ok: bool, http_status: int, message: string, credited: bool}
     */
    public function processVerifyResponse(Deposit $deposit, Response $response): array
    {
        $result = $response->json();

        if (! is_array($result)) {
            Log::warning('Paystack verify returned non-JSON', [
                'reference' => $deposit->reference,
                'status' => $response->status(),
            ]);

            return [
                'ok' => false,
                'http_status' => 502,
                'message' => 'Unexpected response from Paystack. Try again shortly.',
                'credited' => false,
            ];
        }

        $paystackData = $result['data'] ?? [];

        if (! is_array($paystackData)) {
            $paystackData = [];
        }

        if (
            ! ($result['status'] ?? false)
            || ($paystackData['status'] ?? null) !== 'success'
        ) {
            $paystackMessage = $result['message'] ?? 'Payment not successful';

            return [
                'ok' => false,
                'http_status' => 422,
                'message' => is_string($paystackMessage) ? $paystackMessage : 'Payment not successful',
                'credited' => false,
            ];
        }

        if (! PaystackService::chargeAmountMatchesNaira((float) $deposit->amount, $paystackData)) {
            Log::warning('Paystack amount mismatch on verify', [
                'reference' => $deposit->reference,
                'expected_kobo' => (int) round((float) $deposit->amount * 100),
                'paystack_kobo' => (int) ($paystackData['amount'] ?? 0),
                'requested_kobo' => $paystackData['requested_amount'] ?? null,
            ]);

            return [
                'ok' => false,
                'http_status' => 422,
                'message' => 'Payment amount does not match deposit.',
                'credited' => false,
            ];
        }

        try {
            $credited = $this->crediting->creditOnce($deposit, 'Wallet funding via Paystack');
        } catch (Throwable $e) {
            Log::error('Deposit credit failed after Paystack success', [
                'reference' => $deposit->reference,
                'message' => $e->getMessage(),
            ]);

            throw new RuntimeException('Could not credit wallet after payment confirmation.', 0, $e);
        }

        return [
            'ok' => true,
            'http_status' => 200,
            'message' => $credited
                ? 'Payment verified successfully'
                : 'Deposit already verified',
            'credited' => $credited,
        ];
    }
}
