<?php

namespace App\Services;

use App\Models\BankAccount;

class PaymentFeeService
{
    /**
     * @return array{net: float, fee: float, gross: float}
     */
    public function depositQuote(string $gateway, ?string $palmpayMethod, float $netAmount): array
    {
        $net = round(max(0, $netAmount), 2);
        $fee = 0.0;

        if ($gateway === 'palmpay') {
            $fee = $this->palmpayPayInPassThroughFee($net, $palmpayMethod);
        }

        $fee = round(max(0, $fee), 2);
        $gross = round($net + $fee, 2);

        return [
            'net' => $net,
            'fee' => $fee,
            'gross' => $gross,
        ];
    }

    /**
     * PalmPay collection fee is on gross; gross = net / (1 - rate) so settlement ≈ net.
     */
    public function palmpayPayInPassThroughFee(float $net, ?string $palmpayMethod): float
    {
        $config = match ($palmpayMethod) {
            'bank_transfer' => config('payment_fees.palmpay.payin.bank_transfer', []),
            'pay_wallet' => config('payment_fees.palmpay.payin.pay_wallet', []),
            default => [],
        };

        if (! is_array($config)) {
            return 0.0;
        }

        $percent = max(0, (float) ($config['percent'] ?? 0));
        $flat = max(0, (float) ($config['flat'] ?? 0));

        if ($percent > 0 && $percent < 100) {
            $rate = $percent / 100;
            $gross = $this->ceilMoney($net / (1 - $rate));

            return max(0, $gross - $net) + $flat;
        }

        return $flat;
    }

    /**
     * @return array{net: float, fee: float, total_debit: float, gross: float}
     */
    public function withdrawalQuote(string $gateway, float $netAmount, ?BankAccount $bankAccount = null): array
    {
        $net = round(max(0, $netAmount), 2);
        $fee = 0.0;

        if ($gateway === 'palmpay') {
            $fee = (float) config('payment_fees.palmpay.payout.bank', 50);

            if ($bankAccount && $this->isPalmpayWalletDestination($bankAccount)) {
                $fee = (float) config('payment_fees.palmpay.payout.wallet', 20);
            }
        }

        $fee = round(max(0, $fee), 2);
        $total = round($net + $fee, 2);

        return [
            'net' => $net,
            'fee' => $fee,
            'total_debit' => $total,
            'gross' => $total,
        ];
    }

    public function palmpayFeeSchedule(): array
    {
        return [
            'payin' => config('payment_fees.palmpay.payin'),
            'payout' => config('payment_fees.palmpay.payout'),
        ];
    }

    protected function isPalmpayWalletDestination(BankAccount $bankAccount): bool
    {
        $name = mb_strtolower((string) $bankAccount->bank_name);

        return str_contains($name, 'palmpay');
    }

    public function expectedDepositChargeKobo(\App\Models\Deposit $deposit): int
    {
        $gross = $deposit->charge_amount;

        if ($gross !== null && (float) $gross > 0) {
            return (int) round((float) $gross * 100);
        }

        return (int) round((float) $deposit->amount * 100);
    }

    public function paidAmountMatchesDeposit(\App\Models\Deposit $deposit, int $paidKobo): bool
    {
        if ($paidKobo <= 0) {
            return false;
        }

        $grossKobo = $this->expectedDepositChargeKobo($deposit);
        $netKobo = (int) round((float) $deposit->amount * 100);

        if ($paidKobo === $grossKobo || $paidKobo === $netKobo) {
            return true;
        }

        return abs($paidKobo - $grossKobo) <= 1 || abs($paidKobo - $netKobo) <= 1;
    }

    protected function ceilMoney(float $amount): float
    {
        return ceil($amount * 100) / 100;
    }
}
