<?php

namespace App\Services;

use App\Jobs\SendUserEmailVerificationJob;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class EmailVerificationService
{
    public function isOutboundMailReady(): bool
    {
        $mailer = (string) config('mail.default');

        if (in_array($mailer, ['log', 'array'], true)) {
            return ! app()->environment('production');
        }

        $from = (string) config('mail.from.address');

        if ($from === '' || str_contains($from, 'example.com')) {
            return false;
        }

        if ($mailer === 'smtp') {
            $host = (string) config('mail.mailers.smtp.host');

            return $host !== '';
        }

        if ($mailer === 'sendmail') {
            return (string) config('mail.mailers.sendmail.path') !== '';
        }

        if (in_array($mailer, ['failover', 'roundrobin'], true)) {
            return $from !== '';
        }

        return true;
    }

    public function usesQueue(): bool
    {
        return (bool) config('email_verification.queue', false)
            && ! app()->runningInConsole();
    }

    public function send(User $user): void
    {
        if ($user->hasVerifiedEmail()) {
            return;
        }

        if (! $this->isOutboundMailReady()) {
            Log::error('Verification email skipped — outbound mail not configured', [
                'user_id' => $user->id,
                'mailer' => config('mail.default'),
                'from' => config('mail.from.address'),
            ]);

            throw new RuntimeException('Outbound mail is not configured on the server.');
        }

        if ($this->usesQueue()) {
            SendUserEmailVerificationJob::dispatch($user->id);

            Log::info('Verification email queued', [
                'user_id' => $user->id,
                'email' => $user->email,
                'queue' => config('email_verification.queue_name'),
            ]);

            return;
        }

        $this->deliverVerificationMail($user);
    }

    /**
     * Send verification mail inline (HTTP + CLI). Do not use terminating callbacks —
     * some PHP-FPM hosts drop shutdown work before SMTP finishes.
     */
    public function deliverVerificationMail(User $user): void
    {
        $fresh = User::find($user->id);

        if (! $fresh || $fresh->hasVerifiedEmail()) {
            return;
        }

        try {
            $fresh->sendEmailVerificationNotification();
        } catch (\Throwable $e) {
            Log::error('Verification email SMTP/notification failed', [
                'user_id' => $fresh->id,
                'email' => $fresh->email,
                'mailer' => config('mail.default'),
                'message' => $e->getMessage(),
            ]);

            throw $e;
        }

        Log::info('Verification email sent', [
            'user_id' => $fresh->id,
            'email' => $fresh->email,
            'mailer' => config('mail.default'),
        ]);
    }
}
