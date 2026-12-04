<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PalmPayService;
use App\Services\PaymentFeeService;
use App\Services\PaystackService;
use App\Support\PaymentGateways;

class PaymentConfigController extends Controller
{
    public function show(PaystackService $paystack, PalmPayService $palmpay, PaymentFeeService $fees)
    {
        $depositGateways = PaymentGateways::depositGateways($paystack, $palmpay);
        $withdrawalGateway = PaymentGateways::withdrawalGateway($paystack, $palmpay);
        $bankListGateway = PaymentGateways::bankListGateway($paystack, $palmpay);
        $bankVerifyGateway = PaymentGateways::bankVerificationGateway($paystack, $palmpay);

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
                    'payin_methods' => in_array('palmpay', $depositGateways, true)
                        ? PaymentGateways::palmpayPayInMethods()
                        : [],
                ],
            ],
            'withdrawals' => [
                'gateway' => $withdrawalGateway,
            ],
            'banks' => [
                'gateway' => $bankListGateway,
                'verification_gateway' => $bankVerifyGateway,
            ],
            'fees' => [
                'palmpay' => $palmpay->isConfigured()
                    ? $fees->palmpayFeeSchedule()
                    : null,
            ],
        ]);
    }
}
