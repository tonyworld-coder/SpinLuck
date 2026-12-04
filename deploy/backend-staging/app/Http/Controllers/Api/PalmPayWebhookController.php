<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deposit;
use App\Models\Withdrawal;
use App\Services\DepositCreditingService;
use App\Services\PalmPayService;
use App\Services\WithdrawalSettlementService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class PalmPayWebhookController extends Controller
{
    public function payin(
        Request $request,
        PalmPayService $palmpay,
        DepositCreditingService $crediting,
    ): Response {
        if (! $palmpay->isConfigured()) {
            return response('success', 200);
        }

        $payload = $request->all();

        if (! $palmpay->verifyWebhookPayload($payload)) {
            Log::warning('PalmPay pay-in webhook rejected — invalid signature', [
                'orderId' => $payload['orderId'] ?? null,
            ]);

            return response('success', 200);
        }

        $orderId = $payload['orderId'] ?? null;
        $orderStatus = (int) ($payload['orderStatus'] ?? 0);

        if (! $orderId || $orderStatus !== 2) {
            return response('success', 200);
        }

        $deposit = Deposit::where('reference', (string) $orderId)
            ->where('gateway', 'palmpay')
            ->first();

        if (! $deposit || $deposit->status === 'success') {
            return response('success', 200);
        }

        $amountKobo = (int) ($payload['amount'] ?? 0);
        $expectedKobo = (int) round(((float) $deposit->amount) * 100);

        if ($amountKobo !== $expectedKobo) {
            Log::warning('PalmPay pay-in webhook amount mismatch', [
                'reference' => $deposit->reference,
                'expected_kobo' => $expectedKobo,
                'paid_kobo' => $amountKobo,
            ]);

            return response('success', 200);
        }

        $crediting->creditOnce($deposit, 'Wallet funding via PalmPay webhook');

        return response('success', 200);
    }

    public function payout(
        Request $request,
        PalmPayService $palmpay,
        WithdrawalSettlementService $settlement,
    ): Response {
        if (! $palmpay->isConfigured()) {
            return response('success', 200);
        }

        $payload = $request->all();

        if (! $palmpay->verifyWebhookPayload($payload)) {
            Log::warning('PalmPay payout webhook rejected — invalid signature', [
                'orderId' => $payload['orderId'] ?? null,
            ]);

            return response('success', 200);
        }

        $orderId = $payload['orderId'] ?? null;
        $orderStatus = (int) ($payload['orderStatus'] ?? 0);

        if (! $orderId) {
            return response('success', 200);
        }

        $withdrawal = Withdrawal::where('reference', $this->withdrawalReferenceFromPayoutOrderId((string) $orderId))
            ->where('payout_gateway', 'palmpay')
            ->first();

        if (! $withdrawal) {
            return response('success', 200);
        }

        if ($orderStatus === 2) {
            if (! in_array($withdrawal->status, ['paid'], true)) {
                $settlement->markPaid($withdrawal);
            }

            return response('success', 200);
        }

        if (in_array($orderStatus, [3, 4], true) && ! in_array($withdrawal->status, ['paid', 'rejected'], true)) {
            $settlement->markFailed(
                $withdrawal,
                (string) ($payload['errorMsg'] ?? $payload['message'] ?? 'PalmPay payout failed.'),
            );
        }

        return response('success', 200);
    }

    protected function withdrawalReferenceFromPayoutOrderId(string $orderId): string
    {
        $prefix = 'WDR_';

        if (str_starts_with($orderId, $prefix)) {
            return substr($orderId, strlen($prefix));
        }

        return $orderId;
    }
}
