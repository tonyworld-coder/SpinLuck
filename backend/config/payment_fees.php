<?php

return [

    'palmpay' => [

        /**
         * Pay-in: PalmPay deducts a % of the collected (gross) amount from settlement.
         * User wallet is credited "net"; gross sent to PalmPay = net / (1 - percent/100).
         * Defaults from merchant tests: bank_transfer ~1%, pay_wallet ~1.2%.
         * Confirm in your PalmPay merchant agreement and adjust env.
         */
        'payin' => [
            'bank_transfer' => [
                'percent' => (float) env('PALMPAY_PAYIN_BANK_TRANSFER_PERCENT', 1),
                'flat' => (float) env('PALMPAY_PAYIN_FEE_BANK_TRANSFER', 0),
            ],
            'pay_wallet' => [
                'percent' => (float) env('PALMPAY_PAYIN_PAY_WALLET_PERCENT', 1.2),
                'flat' => (float) env('PALMPAY_PAYIN_FEE_PAY_WALLET', 0),
            ],
        ],

        'payout' => [
            'bank' => (float) env('PALMPAY_PAYOUT_FEE_BANK', 50),
            'wallet' => (float) env('PALMPAY_PAYOUT_FEE_WALLET', 20),
        ],

    ],

];
