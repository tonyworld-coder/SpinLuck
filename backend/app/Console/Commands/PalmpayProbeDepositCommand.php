<?php

namespace App\Console\Commands;

use App\Models\Deposit;
use App\Services\PalmPayDepositReconciler;
use App\Services\PalmPayService;
use App\Services\PaymentFeeService;
use App\Support\PalmPayPayInOrder;
use Illuminate\Console\Command;

class PalmpayProbeDepositCommand extends Command
{
    protected $signature = 'deposits:palmpay-probe {reference : Deposit reference (PL...)} {--credit : Credit wallet if PalmPay shows success}';

    protected $description = 'Show PalmPay queryStatus for one deposit (debug auto-funding)';

    public function handle(
        PalmPayService $palmpay,
        PalmPayDepositReconciler $reconciler,
        PaymentFeeService $fees,
    ): int {
        $reference = (string) $this->argument('reference');

        $deposit = Deposit::where('reference', $reference)->first();

        if (! $deposit) {
            $this->error("No deposit found for reference: {$reference}");

            return self::FAILURE;
        }

        $this->line('Deposit');
        $this->table(
            ['Field', 'Value'],
            [
                ['reference', $deposit->reference],
                ['gateway', $deposit->gateway],
                ['status', $deposit->status],
                ['failure_reason', $deposit->failure_reason ?? '—'],
                ['amount (net ₦)', $deposit->amount],
                ['charge_amount (gross ₦)', $deposit->charge_amount ?? '—'],
                ['provider_order_ref', $deposit->provider_order_ref ?? '—'],
                ['created_at', $deposit->created_at?->toDateTimeString() ?? '—'],
            ],
        );

        if ($deposit->gateway !== 'palmpay') {
            $this->warn('This is not a PalmPay deposit.');

            return self::FAILURE;
        }

        if (! $palmpay->isConfigured()) {
            $this->error('PalmPay is not configured on this server.');

            return self::FAILURE;
        }

        $this->line('PalmPay API: '.config('palmpay.api_base_url').' ('.config('palmpay.environment').')');
        $this->line('Notify URL for new orders: '.$palmpay->payInNotifyUrl());
        $this->line('Expected gross kobo: '.$fees->expectedDepositChargeKobo($deposit));

        try {
            $order = $palmpay->queryPayInOrder(
                orderId: $deposit->reference,
                orderNo: $deposit->provider_order_ref ?: null,
            );
        } catch (\Throwable $e) {
            $this->error('queryPayInOrder failed: '.$e->getMessage());
            $this->line('Check PALMPAY_ENVIRONMENT (sandbox vs production) and keys match the portal.');

            return self::FAILURE;
        }

        $status = PalmPayPayInOrder::orderStatus($order);
        $paidKobo = PalmPayPayInOrder::amountKobo($order);

        $this->line('');
        $this->info('PalmPay queryStatus response (data):');
        $this->line(json_encode($order, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        $this->line('');
        $this->line('orderStatus: '.$status.' ('.PalmPayPayInOrder::statusLabel($status).')');
        $this->line('paid kobo from API: '.$paidKobo);
        $this->line('amount matches deposit: '.($fees->paidAmountMatchesDeposit($deposit, $paidKobo) ? 'yes' : 'NO'));

        if ($status !== 2) {
            $this->warn('PalmPay does not report success yet — wallet will not credit until orderStatus=2.');
            if ($status === 4) {
                $this->line('Order closed — user may have paid after expiry or wrong amount; contact PalmPay with orderNo.');
            }

            return self::SUCCESS;
        }

        if (! $fees->paidAmountMatchesDeposit($deposit, $paidKobo)) {
            $this->error('PalmPay says paid but amount does not match — fix fee/charge_amount or check transfer amount.');

            return self::FAILURE;
        }

        if ($this->option('credit')) {
            $result = $reconciler->reconcileFromProvider($deposit, 'Wallet funding via palmpay-probe');
            $this->info($result['message']);

            return ($result['ok'] ?? false) ? self::SUCCESS : self::FAILURE;
        }

        $this->line('Run with --credit to apply wallet credit when status is success.');

        return self::SUCCESS;
    }
}
