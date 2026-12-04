<?php

namespace App\Jobs;

use App\Models\User;
use App\Services\EmailVerificationService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Throwable;

class SendUserEmailVerificationJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries;

    /** @var array<int, int> */
    public array $backoff;

    public function __construct(public int $userId)
    {
        $this->tries = (int) config('email_verification.tries', 8);
        $this->backoff = config('email_verification.backoff', [30, 60, 120, 300, 600]);

        $this->onConnection((string) config('email_verification.connection', 'database'));
        $this->onQueue((string) config('email_verification.queue_name', 'default'));
    }

    public function handle(EmailVerificationService $verification): void
    {
        $user = User::find($this->userId);

        if (! $user || $user->hasVerifiedEmail()) {
            return;
        }

        if (! $verification->isOutboundMailReady()) {
            Log::warning('Verification email job delayed — outbound mail not ready', [
                'user_id' => $this->userId,
                'attempt' => $this->attempts(),
            ]);
            $this->release($this->backoffSeconds());

            return;
        }

        $verification->deliverVerificationMail($user);

        Log::info('Verification email sent (queued job)', [
            'user_id' => $user->id,
            'email' => $user->email,
            'mailer' => config('mail.default'),
        ]);
    }

    public function failed(Throwable $e): void
    {
        Log::error('Verification email job failed permanently', [
            'user_id' => $this->userId,
            'message' => $e->getMessage(),
        ]);
    }

    private function backoffSeconds(): int
    {
        $index = max(0, $this->attempts() - 1);

        return $this->backoff[$index] ?? (int) end($this->backoff);
    }
}
