<?php

namespace App\Services;

use App\Models\Deposit;
use App\Models\User;
use App\Models\Withdrawal;
use Carbon\Carbon;
use RuntimeException;

class WithdrawalFraudGuard
{
    public function assertCanWithdraw(User $user, float $amount): void
    {
        if (! $user->hasVerifiedEmail()) {
            throw new RuntimeException('Verify your email before withdrawing.');
        }

        $minHours = (int) config('withdrawals.min_account_age_hours', 24);

        if ($minHours > 0 && $user->created_at->gt(now()->subHours($minHours))) {
            throw new RuntimeException(
                'Your account must be at least '.$minHours.' hours old before you can withdraw.'
            );
        }

        if (config('withdrawals.require_successful_deposit', true)) {
            $hasDeposit = Deposit::where('user_id', $user->id)
                ->where('status', 'success')
                ->exists();

            if (! $hasDeposit) {
                throw new RuntimeException(
                    'Fund your wallet at least once before requesting a withdrawal.'
                );
            }
        }

        $min = (float) config('withdrawals.min_amount', 100);
        $max = (float) config('withdrawals.max_amount', 500000);

        if ($amount < $min || $amount > $max) {
            throw new RuntimeException(
                'Withdrawal amount must be between ₦'.number_format($min).' and ₦'.number_format($max).'.'
            );
        }

        $dailyLimit = (float) config('withdrawals.daily_limit_per_user', 1000000);
        $todayTotal = Withdrawal::where('user_id', $user->id)
            ->whereIn('status', ['pending', 'processing', 'paid'])
            ->where('created_at', '>=', Carbon::today())
            ->sum('amount');

        if ($todayTotal + $amount > $dailyLimit) {
            throw new RuntimeException(
                'Daily withdrawal limit exceeded (₦'.number_format($dailyLimit).' per day).'
            );
        }
    }

    public function assertBankNameMatchesUser(User $user, string $resolvedAccountName): void
    {
        $min = (int) config('withdrawals.name_match_min_percent', 40);
        $score = PaystackService::nameMatchScore($user->name, $resolvedAccountName);

        if ($score < $min) {
            throw new RuntimeException(
                'Bank account name does not match your profile name closely enough. '.
                'Use an account registered in your name ('.$user->name.').'
            );
        }
    }
}
