<?php

namespace App\Services;

use App\Models\Deposit;
use App\Models\User;
use App\Models\Withdrawal;
use App\Notifications\ActivityNotification;
use Illuminate\Support\Facades\Log;

class UserNotificationService
{
    public function depositSucceeded(User $user, Deposit $deposit): void
    {
        $amount = number_format((float) $deposit->amount, 2);

        $this->send(
            $user,
            'deposit_success',
            'Wallet funded',
            "₦{$amount} has been added to your SpinLuck wallet.",
            '/wallet',
            ['reference' => $deposit->reference, 'amount' => (float) $deposit->amount]
        );
    }

    public function depositExpired(User $user, Deposit $deposit): void
    {
        $amount = number_format((float) $deposit->amount, 2);

        $this->send(
            $user,
            'deposit_expired',
            'Deposit expired',
            "Your ₦{$amount} wallet funding request expired before payment was received. You can start a new deposit anytime.",
            '/wallet',
            ['reference' => $deposit->reference]
        );
    }

    public function withdrawalSubmitted(User $user, Withdrawal $withdrawal): void
    {
        $amount = number_format((float) $withdrawal->amount, 2);

        $this->send(
            $user,
            'withdrawal_submitted',
            'Withdrawal submitted',
            "We're processing your ₦{$amount} withdrawal to your bank (ref {$withdrawal->reference}).",
            '/wallet',
            ['reference' => $withdrawal->reference]
        );
    }

    public function withdrawalPaid(User $user, Withdrawal $withdrawal): void
    {
        $amount = number_format((float) $withdrawal->amount, 2);

        $this->send(
            $user,
            'withdrawal_paid',
            'Withdrawal sent',
            "₦{$amount} has been sent to your bank account (ref {$withdrawal->reference}).",
            '/wallet',
            ['reference' => $withdrawal->reference]
        );
    }

    public function withdrawalFailed(User $user, Withdrawal $withdrawal, ?string $reason = null): void
    {
        $amount = number_format((float) $withdrawal->amount, 2);
        $detail = $reason ? ' '.$reason : ' Funds remain in your wallet.';

        $this->send(
            $user,
            'withdrawal_failed',
            'Withdrawal failed',
            "Your ₦{$amount} withdrawal could not be completed (ref {$withdrawal->reference}).{$detail}",
            '/wallet',
            ['reference' => $withdrawal->reference, 'reason' => $reason]
        );
    }

    public function withdrawalRejected(User $user, Withdrawal $withdrawal, ?string $reason = null): void
    {
        $amount = number_format((float) $withdrawal->amount, 2);
        $detail = $reason ? " Reason: {$reason}" : '';

        $this->send(
            $user,
            'withdrawal_rejected',
            'Withdrawal rejected',
            "Your ₦{$amount} withdrawal was rejected (ref {$withdrawal->reference}).{$detail} Locked funds were released to your wallet.",
            '/wallet',
            ['reference' => $withdrawal->reference, 'reason' => $reason]
        );
    }

    protected function send(
        User $user,
        string $event,
        string $title,
        string $message,
        string $actionPath,
        array $meta = [],
    ): void {
        $notification = new ActivityNotification($event, $title, $message, $actionPath, $meta);

        try {
            $user->notifyNow($notification);
        } catch (\Throwable $e) {
            Log::error('In-app / push notification failed', [
                'user_id' => $user->id,
                'event' => $event,
                'message' => $e->getMessage(),
            ]);
        }
    }
}
