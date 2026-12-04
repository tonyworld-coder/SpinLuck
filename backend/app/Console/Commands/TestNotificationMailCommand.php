<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Throwable;

class TestNotificationMailCommand extends Command
{
    protected $signature = 'mail:test-notification {to : Recipient email address}';

    protected $description = 'Send a test system email (same mail channel as verify email / password reset)';

    public function handle(): int
    {
        $to = (string) $this->argument('to');
        $mailer = (string) config('mail.default');

        $this->line("Mailer: {$mailer}");
        $this->line('Uses the auth notification mail channel (verify / reset password).');

        if (in_array($mailer, ['log', 'array'], true)) {
            $this->error('MAIL_MAILER='.$mailer.' does not deliver to real inboxes.');

            return self::FAILURE;
        }

        if ($mailer === 'failover') {
            $this->warn('MAIL_MAILER=failover — if sendmail accepts locally, SMTP may report success without Gmail delivery.');
        }

        $notification = new class extends Notification
        {
            public function via(object $notifiable): array
            {
                return ['mail'];
            }

            public function toMail(object $notifiable): MailMessage
            {
                return (new MailMessage)
                    ->subject('SpinLuck system email test')
                    ->line('If you see this, noreply@ auth mail (verify / reset) is working.')
                    ->line('Wallet and game alerts are in-app only — not sent by email.');
            }
        };

        try {
            NotificationFacade::route('mail', $to)->notifyNow($notification);
        } catch (Throwable $e) {
            $this->error('Send failed: '.$e->getMessage());

            return self::FAILURE;
        }

        $this->info("System mail test accepted by mailer for {$to}.");

        return self::SUCCESS;
    }
}
