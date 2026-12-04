<?php

namespace App\Support;

use App\Services\PalmPayService;
use App\Services\PaystackService;

class PaymentGateways
{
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

    public static function bankVerificationGateway(PaystackService $paystack, PalmPayService $palmpay): string
    {
        $explicit = config('payments.bank_verification_gateway');

        if (is_string($explicit) && $explicit !== '') {
            if ($explicit === 'palmpay') {
                return 'paystack';
            }

            return $explicit;
        }

        $withdrawal = self::withdrawalGateway($paystack, $palmpay);

        if ($withdrawal === 'palmpay') {
            return 'paystack';
        }

        return $withdrawal;
    }
}
