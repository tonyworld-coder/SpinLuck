<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

/*
|--------------------------------------------------------------------------
| Console Routes
|--------------------------------------------------------------------------
|
| This file is where you may define all of your Closure based console
| commands. Each Closure is bound to a command instance allowing a
| simple approach to interacting with each command's IO methods.
|
*/

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('paystack:verify-deposit {reference}', function (string $reference) {
    $deposit = \App\Models\Deposit::where('reference', $reference)->first();

    if (! $deposit) {
        $this->error("No deposit found for reference: {$reference}");

        return 1;
    }

    $verifier = app(\App\Services\PaystackDepositVerifier::class);
    $result = $verifier->verifyAndCredit($deposit);

    if ($result['ok']) {
        $this->info($result['message']);

        return 0;
    }

    $this->warn($result['message']);

    return 1;
})->purpose('Verify a Paystack deposit and credit wallet (same as deposit:verify-paystack)');
