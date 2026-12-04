<?php

namespace App\Jobs;

use App\Models\Withdrawal;
use App\Services\PalmPayWithdrawalProcessor;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ProcessPalmPayWithdrawalJob implements ShouldQueue, ShouldBeUnique
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $uniqueFor = 600;

    public function __construct(public int $withdrawalId) {}

    public function uniqueId(): string
    {
        return 'palmpay-withdrawal:'.$this->withdrawalId;
    }

    public function handle(PalmPayWithdrawalProcessor $processor): void
    {
        $withdrawal = Withdrawal::with('bankAccount')->find($this->withdrawalId);

        if (! $withdrawal) {
            return;
        }

        $processor->process($withdrawal);
    }
}
