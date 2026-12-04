<?php

namespace App\Support;

use App\Services\PalmPayService;
use App\Services\PaystackService;

class PaymentGateways
{
    /** @return list<string> */
    public static function palmpayPayInMethods(): array
    {
        $allowed = ['bank_transfer', 'pay_wallet'];
        $configured = config('palmpay.payin_methods', $allowed);

        return array_values(array_intersect($allowed, $configured));
    }

    /** @return list<string> */
    public static function depositGateways(PaystackService $paystack, PalmPayService $palmpay): array
    {
        $configured = config('payments.deposit_gateways', ['paystack']);
        $enabled = [];

        foreach ($configured as $gateway) {
            if ($gateway === 'paystack' && $paystack->isConfigured()) {
                $enabled[] = 'paystack';
            }

            if ($gateway === 'palmpay' && $palmpay->isConfigured()) {
                $enabled[] = 'palmpay';
            }
        }

        return $enabled ?: ($paystack->isConfigured() ? ['paystack'] : []);
    }

    public static function withdrawalGateway(PaystackService $paystack, PalmPayService $palmpay): string
    {
        $preferred = (string) config('payments.withdrawal_gateway', 'paystack');

        if ($preferred === 'palmpay' && $palmpay->isConfigured()) {
            return 'palmpay';
        }

        if ($preferred === 'paystack' && $paystack->isConfigured()) {
            return 'paystack';
        }

        if ($palmpay->isConfigured()) {
            return 'palmpay';
        }

        return $paystack->isConfigured() ? 'paystack' : $preferred;
    }

    /** Paystack resolve / name enquiry (even when payouts are PalmPay). */
    public static function bankVerificationGateway(PaystackService $paystack, PalmPayService $palmpay): string
    {
        $explicit = config('payments.bank_verification_gateway');

        if (is_string($explicit) && $explicit !== '') {
            if ($explicit === 'palmpay') {
                return 'paystack';
            }

            return $explicit;
        }

        if ($paystack->isConfigured()) {
            return 'paystack';
        }

        return self::withdrawalGateway($paystack, $palmpay);
    }

    /** Bank dropdown list — PalmPay codes when PalmPay pays out. */
    public static function bankListGateway(PaystackService $paystack, PalmPayService $palmpay): string
    {
        if (
            self::withdrawalGateway($paystack, $palmpay) === 'palmpay'
            && $palmpay->isConfigured()
        ) {
            return 'palmpay';
        }

        return self::bankVerificationGateway($paystack, $palmpay);
    }
}
