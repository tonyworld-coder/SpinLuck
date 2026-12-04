<?php

namespace App\Console\Commands;

use App\Models\Deposit;
use App\Services\UserNotificationService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Config;

class ExpirePendingDepositsCommand extends Command
{
    protected $signature = 'deposits:expire-pending';

    protected $description = 'Mark abandoned pending deposits as expired (no payment received)';

    public function handle(UserNotificationService $userNotifications): int
    {
        $fallbackMinutes = (int) Config::get('palmpay.order_expire_seconds', 1800) / 60;
        $total = 0;

        $expireOne = function (Deposit $deposit) use ($userNotifications, &$total): void {
            $deposit->update([
                'status' => 'failed',
                'failure_reason' => 'expired',
            ]);
            $total++;

            $user = $deposit->user;
            if ($user) {
                $userNotifications->depositExpired($user, $deposit->fresh());
            }
        };

        Deposit::query()
            ->with('user')
            ->where('status', 'pending')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now())
            ->orderBy('id')
            ->eachById($expireOne, 50);

        Deposit::query()
            ->with('user')
            ->where('status', 'pending')
            ->whereNull('expires_at')
            ->where('created_at', '<', now()->subMinutes(max(1, $fallbackMinutes)))
            ->orderBy('id')
            ->eachById($expireOne, 50);

        if ($total > 0) {
            $this->info("Expired {$total} pending deposit(s).");
        }

        return self::SUCCESS;
    }
}
