<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deposit;
use App\Models\Withdrawal;
use App\Services\PalmPayDepositReconciler;
use App\Services\PalmPayService;
use App\Services\WithdrawalSettlementService;
use App\Support\PalmPayWebhookPayload;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class PalmPayWebhookController extends Controller
{
    public function payin(
        Request $request,
        PalmPayService $palmpay,
        PalmPayDepositReconciler $reconciler,
    ): Response {
        if (! $palmpay->isConfigured()) {
            return response('success', 200);
        }

        $payload = PalmPayWebhookPayload::fromRequest($request);

        $skipVerify = (bool) config('palmpay.webhook_skip_verify', false);

        if (! $skipVerify && ! $palmpay->verifyWebhookPayload($payload)) {
            Log::warning('PalmPay pay-in webhook rejected — invalid signature', [
                'orderId' => $payload['orderId'] ?? null,
                'keys' => array_keys($payload),
            ]);

            return response('success', 200);
        }

        $orderId = $payload['orderId'] ?? $payload['order_id'] ?? null;
        $orderStatus = (int) ($payload['orderStatus'] ?? $payload['order_status'] ?? 0);

        if (! $orderId || $orderStatus !== 2) {
            return response('success', 200);
        }

        $deposit = Deposit::query()
            ->where('gateway', 'palmpay')
            ->where(function ($q) use ($orderId) {
                $q->where('reference', (string) $orderId);

                if (Schema::hasColumn('deposits', 'provider_order_ref')) {
                    $q->orWhere('provider_order_ref', (string) $orderId);
                }
            })
            ->first();

        if (! $deposit || $deposit->status === 'success') {
            if ($orderId && $orderStatus === 2 && ! $deposit) {
                Log::warning('PalmPay pay-in webhook: deposit not found', [
                    'orderId' => $orderId,
                ]);
            }

            return response('success', 200);
        }

        $result = $reconciler->applySuccessfulOrder($deposit, $payload, 'Wallet funding via PalmPay webhook');

        if (($result['credited'] ?? false) === true) {
            Log::info('PalmPay pay-in webhook credited wallet', [
                'reference' => $deposit->reference,
            ]);
        }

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
