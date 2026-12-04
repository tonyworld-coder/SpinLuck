<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\EmailVerificationService;
use Illuminate\Console\Command;

class SendUserVerificationEmailCommand extends Command
{
    protected $signature = 'email:send-verification {email : User email address}';

    protected $description = 'Send (or resend) the email verification link to one user';

    public function handle(EmailVerificationService $verificationMail): int
    {
        $email = (string) $this->argument('email');
        $user = User::where('email', $email)->first();

        if (! $user) {
            $this->error("No user found for {$email}.");

            return self::FAILURE;
        }

        if ($user->hasVerifiedEmail()) {
            $this->warn('Email is already verified.');

            return self::SUCCESS;
        }

        if (! $verificationMail->isOutboundMailReady()) {
            $this->error('Outbound mail is not configured (check MAIL_* in .env).');
            $this->line('Run: php artisan mail:test '.$email);

            return self::FAILURE;
        }

        try {
            $verificationMail->send($user);
        } catch (\Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $this->info("Verification email sent to {$email}.");

        return self::SUCCESS;
    }
}
