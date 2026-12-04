<?php

namespace App\Console\Commands;

use App\Models\Deposit;
use App\Services\PaystackDepositVerifier;
use Illuminate\Console\Command;
use Throwable;

class VerifyPaystackDepositCommand extends Command
{
    protected $signature = 'deposit:verify-paystack {reference : Deposit reference e.g. DEP_3HHN32OSQXVU}';

    protected $description = 'Verify a Paystack deposit with Paystack API and credit wallet if successful';

    public function handle(PaystackDepositVerifier $verifier): int
    {
        $reference = (string) $this->argument('reference');

        $deposit = Deposit::where('reference', $reference)->first();

        if (! $deposit) {
            $this->error("No deposit found for reference: {$reference}");

            return self::FAILURE;
        }

        if (($deposit->gateway ?? 'paystack') !== 'paystack') {
            $this->error('This deposit is not a Paystack deposit (gateway='.$deposit->gateway.').');

            return self::FAILURE;
        }

        $this->info("Deposit #{$deposit->id} user={$deposit->user_id} amount={$deposit->amount} status={$deposit->status}");

        try {
            $result = $verifier->verifyAndCredit($deposit);
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        if ($result['ok']) {
            $this->info($result['message']);

            return self::SUCCESS;
        }

        $this->warn($result['message']);

        return self::FAILURE;
    }
}
