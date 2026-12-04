<?php

namespace App\Jobs;

use App\Models\Withdrawal;
use App\Services\PaystackWithdrawalProcessor;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ProcessPaystackWithdrawalJob implements ShouldQueue, ShouldBeUnique
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $uniqueFor = 600;

    public function __construct(public int $withdrawalId) {}

    public function uniqueId(): string
    {
        return 'paystack-withdrawal:'.$this->withdrawalId;
    }

    public function handle(PaystackWithdrawalProcessor $processor): void
    {
        $withdrawal = Withdrawal::with('bankAccount')->find($this->withdrawalId);

        if (! $withdrawal) {
            return;
        }

        $processor->process($withdrawal);
    }
}
