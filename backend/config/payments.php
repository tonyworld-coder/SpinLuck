<?php

$depositGateways = array_values(array_filter(array_map(
    trim(...),
    explode(',', (string) env('PAYMENT_DEPOSIT_GATEWAYS', 'paystack'))
)));

return [

    'deposit_gateways' => $depositGateways ?: ['paystack'],

    'withdrawal_gateway' => env('PAYMENT_WITHDRAWAL_GATEWAY', 'paystack'),

    'bank_verification_gateway' => env('PAYMENT_BANK_VERIFICATION_GATEWAY'),

];
