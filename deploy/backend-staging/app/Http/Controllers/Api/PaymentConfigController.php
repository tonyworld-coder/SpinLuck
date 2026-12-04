<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PalmPayService;
use App\Services\PaystackService;
use App\Support\PaymentGateways;

class PaymentConfigController extends Controller
{
    public function show(PaystackService $paystack, PalmPayService $palmpay)
    {
        $depositGateways = PaymentGateways::depositGateways($paystack, $palmpay);
        $withdrawalGateway = PaymentGateways::withdrawalGateway($paystack, $palmpay);
        $bankGateway = PaymentGateways::bankVerificationGateway($paystack, $palmpay);

        return response()->json([
            'deposits' => [
                'gateways' => $depositGateways,
                'paystack' => [
                    'enabled' => in_array('paystack', $depositGateways, true),
                    'public_key' => in_array('paystack', $depositGateways, true)
                        ? config('paystack.public_key')
                        : null,
                ],
                'palmpay' => [
                    'enabled' => in_array('palmpay', $depositGateways, true),
                    'environment' => config('palmpay.environment'),
                ],
            ],
            'withdrawals' => [
                'gateway' => $withdrawalGateway,
            ],
            'banks' => [
                'gateway' => $bankGateway,
            ],
        ]);
    }
}
