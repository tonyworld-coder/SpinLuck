<?php

namespace App\Services;

use App\Models\Deposit;
use App\Support\PalmPayPayInOrder;
use Illuminate\Support\Facades\Log;

class PalmPayDepositReconciler
{
    public function __construct(
        protected PalmPayService $palmpay,
        protected PaymentFeeService $fees,
        protected DepositCreditingService $crediting,
    ) {}

    /**
     * @return array{ok: bool, credited: bool, pending: bool, message: string, palmpay_status?: int, palmpay_status_label?: string}
     */
    public function reconcileFromProvider(Deposit $deposit, string $creditDescription): array
    {
        if ($deposit->gateway !== 'palmpay') {
            return [
                'ok' => false,
                'credited' => false,
                'pending' => false,
                'message' => 'Not a PalmPay deposit.',
            ];
        }

        if ($deposit->status === 'success') {
            return [
                'ok' => true,
                'credited' => false,
                'pending' => false,
                'message' => 'Deposit already verified.',
            ];
        }

        if (! $this->palmpay->isConfigured()) {
            return [
                'ok' => false,
                'credited' => false,
                'pending' => false,
                'message' => 'PalmPay is not configured.',
            ];
        }

        try {
            $order = $this->queryPayInOrderForDeposit($deposit);
        } catch (\Throwable $e) {
            Log::warning('PalmPay pay-in status query failed', [
                'reference' => $deposit->reference,
                'provider_order_ref' => $deposit->provider_order_ref,
                'message' => $e->getMessage(),
            ]);

            return [
                'ok' => false,
                'credited' => false,
                'pending' => true,
                'message' => 'Payment not confirmed yet. Try again shortly.',
            ];
        }

        return $this->applySuccessfulOrder($deposit, $order, $creditDescription);
    }

    /**
     * @param  array<string, mixed>  $order  PalmPay queryStatus or webhook fields
     * @return array{ok: bool, credited: bool, pending: bool, message: string}
     */
    public function applySuccessfulOrder(Deposit $deposit, array $order, string $creditDescription): array
    {
        $orderStatus = PalmPayPayInOrder::orderStatus($order);

        if ($orderStatus !== 2) {
            Log::info('PalmPay pay-in not successful yet', [
                'reference' => $deposit->reference,
                'orderStatus' => $orderStatus,
                'status_label' => PalmPayPayInOrder::statusLabel($orderStatus),
                'orderNo' => $order['orderNo'] ?? null,
            ]);

            return [
                'ok' => false,
                'credited' => false,
                'pending' => true,
                'message' => 'Payment not successful',
                'palmpay_status' => $orderStatus,
                'palmpay_status_label' => PalmPayPayInOrder::statusLabel($orderStatus),
            ];
        }

        $paidKobo = PalmPayPayInOrder::amountKobo($order);

        if (! $this->fees->paidAmountMatchesDeposit($deposit, $paidKobo)) {
            Log::warning('PalmPay pay-in amount mismatch', [
                'reference' => $deposit->reference,
                'expected_gross_kobo' => $this->fees->expectedDepositChargeKobo($deposit),
                'expected_net_kobo' => (int) round((float) $deposit->amount * 100),
                'paid_kobo' => $paidKobo,
            ]);

            return [
                'ok' => false,
                'credited' => false,
                'pending' => false,
                'message' => 'Payment amount does not match deposit.',
            ];
        }

        $this->persistPayInFee($deposit, $order);

        $credited = $this->crediting->creditOnce($deposit->fresh(), $creditDescription);

        return [
            'ok' => true,
            'credited' => $credited,
            'pending' => false,
            'message' => $credited
                ? 'Payment verified successfully'
                : 'Deposit already verified',
        ];
    }

    /**
     * @param  array<string, mixed>  $order
     */
    protected function persistPayInFee(Deposit $deposit, array $order): void
    {
        $feeBlock = $order['fee'] ?? null;

        if (! is_array($feeBlock)) {
            return;
        }

        $actual = (float) ($feeBlock['fee'] ?? 0);

        if ($actual <= 0) {
            return;
        }

        $deposit->update(['provider_fee_actual' => round($actual / 100, 2)]);
    }

    /** @return array<string, mixed> */
    protected function queryPayInOrderForDeposit(Deposit $deposit): array
    {
        $orderNo = $deposit->provider_order_ref;

        if (is_string($orderNo) && $orderNo !== '') {
            return $this->palmpay->queryPayInOrder(
                orderId: $deposit->reference,
                orderNo: $orderNo,
            );
        }

        return $this->palmpay->queryPayInOrder(orderId: $deposit->reference);
    }
}
