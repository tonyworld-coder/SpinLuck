<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;
use Throwable;

class TestOutboundMailCommand extends Command
{
    protected $signature = 'mail:test {to : Recipient email address}';

    protected $description = 'Send a test email using current MAIL_* settings (run on the API server)';

    public function handle(): int
    {
        $to = (string) $this->argument('to');

        $mailer = config('mail.default');
        $host = config('mail.mailers.smtp.host');
        $port = config('mail.mailers.smtp.port');
        $encryption = config('mail.mailers.smtp.encryption') ?: '(none)';
        $username = config('mail.mailers.smtp.username');
        $from = config('mail.from.address');

        $this->line("Mailer: {$mailer}");
        if ($mailer === 'failover') {
            $this->warn('failover mailer: success here does not prove Gmail inbox delivery (sendmail may accept locally).');
        }
        $this->line("SMTP: {$host}:{$port} (encryption: {$encryption})");
        $this->line("Username: ".($username ?: '(empty)'));
        $this->line("From: ".($from ?: '(empty)'));

        if (in_array($mailer, ['log', 'array'], true)) {
            $this->error('MAIL_MAILER='.$mailer.' does not deliver to real inboxes.');
            $this->line('Set MAIL_MAILER=smtp in .env, then: php artisan config:clear');

            return self::FAILURE;
        }

        if (! config('mail.mailers.smtp.password')) {
            $this->warn('MAIL_PASSWORD appears empty — fix .env then run: php artisan config:clear');
        }

        if (app()->environment('production') && in_array($host, ['127.0.0.1', 'localhost'], true)) {
            $this->warn('MAIL_HOST is localhost — mail may be accepted locally but never reach Gmail. Use your host SMTP (e.g. mail.spinluck.ng).');
        }

        try {
            Mail::raw('SpinLuck SMTP test at '.now()->toIso8601String(), function ($message) use ($to) {
                $message->to($to)->subject('SpinLuck mail test');
            });
        } catch (Throwable $e) {
            $message = $e->getMessage();
            $this->error('Send failed: '.$message);
            $this->line('');

            if (str_contains($message, '451') && str_contains($message, 'Ratelimit')) {
                $this->warn('Host SMTP auth rate limit (smtp_auth_limit_hourly) — mail is blocked until the window resets.');
                $this->line('  • Stop running mail:test in a loop; wait ~1 hour before retrying SMTP auth.');
                $this->line('  • Prefer sendmail on LiteHost/cPanel (no per-message SMTP login):');
                $this->line('      MAIL_MAILER=sendmail');
                $this->line('      MAIL_SENDMAIL_PATH="/usr/sbin/sendmail -t -i"');
                $this->line('  • Or SMTP via localhost (same mailbox password, often fewer limits):');
                $this->line('      MAIL_HOST=localhost  MAIL_PORT=587  (keep USERNAME/PASSWORD)');
                $this->line('  • Ask LiteHost support to raise SMTP auth limits or use Brevo/SendGrid SMTP.');
            } else {
                $this->line('LiteHost/cPanel: copy host + port from Email → Connect your device for noreply@.');
                $this->line('If mail.spinluck.ng fails, try MAIL_HOST=localhost with the same port and credentials.');
            }

            $this->line('After .env edits: php artisan config:clear (do not config:cache until mail works).');

            return self::FAILURE;
        }

        $this->info("SMTP accepted test message for {$to}.");
        $this->line('');
        $this->warn('This does NOT guarantee Gmail inbox delivery.');
        $this->line('Next: Gmail → Spam, Promotions, All Mail → search "SpinLuck mail test".');
        $this->line('Hosting panel → Email → Track Delivery (look for bounces to '.$to.').');
        $this->line('Also run: php artisan mail:test-notification '.$to);
        $this->line('Run: php artisan mail:diagnostics');
        $this->line('See: docs/EMAIL-VERIFICATION-TROUBLESHOOTING.md');

        return self::SUCCESS;
    }
}
