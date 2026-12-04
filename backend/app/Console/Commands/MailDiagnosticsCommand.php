<?php

namespace App\Console\Commands;

use App\Services\EmailVerificationService;
use Illuminate\Console\Command;

class MailDiagnosticsCommand extends Command
{
    protected $signature = 'mail:diagnostics';

    protected $description = 'Show effective MAIL_* config and deliverability hints (run on API server)';

    public function handle(EmailVerificationService $verification): int
    {
        $mailer = (string) config('mail.default');
        $host = (string) config('mail.mailers.smtp.host');
        $port = (string) config('mail.mailers.smtp.port');
        $encryption = config('mail.mailers.smtp.encryption') ?: '(none)';
        $username = (string) config('mail.mailers.smtp.username');
        $from = (string) config('mail.from.address');
        $fromName = (string) config('mail.from.name');
        $ehlo = (string) config('mail.mailers.smtp.local_domain');
        $hasPassword = (string) config('mail.mailers.smtp.password') !== '';

        $verificationQueued = (bool) config('email_verification.queue', false);
        $failoverMailers = $mailer === 'failover'
            ? implode(', ', config('mail.mailers.failover.mailers', []))
            : '';

        $this->line('Effective mail configuration (after config cache / .env):');
        $this->table(
            ['Key', 'Value'],
            [
                ['APP_ENV', (string) config('app.env')],
                ['MAIL_MAILER (default)', $mailer],
                ['MAIL_FAILOVER_MAILERS', $failoverMailers ?: '(n/a)'],
                ['MAIL_HOST', $host ?: '(empty)'],
                ['MAIL_PORT', $port],
                ['MAIL_ENCRYPTION', (string) $encryption],
                ['MAIL_USERNAME', $username ?: '(empty)'],
                ['MAIL_PASSWORD', $hasPassword ? '(set)' : '(empty — will fail or use wrong relay)'],
                ['MAIL_FROM_ADDRESS', $from ?: '(empty)'],
                ['MAIL_FROM_NAME', $fromName ?: '(empty)'],
                ['MAIL_EHLO_DOMAIN', $ehlo ?: '(empty)'],
                ['Activity/game Gmail', 'off (in-app bell + push only)'],
                ['Auth Gmail (verify/reset)', 'uses MAIL_* below'],
                ['EMAIL_VERIFICATION_QUEUE', $verificationQueued ? 'true' : 'false'],
            ],
        );

        if ($mailer === 'failover') {
            $this->warn('MAIL_MAILER=failover can make mail:test succeed while Gmail gets nothing (sendmail accepts locally).');
            $this->line('Use MAIL_MAILER=smtp + mail.spinluck.ng — see docs/LITEHOST-OUTBOUND-EMAIL.md');
        }

        if ($host === 'mail.spinluck.ng' || str_contains($host, 'litehost')) {
            $this->line('LiteHost: enable DKIM in cPanel Email Deliverability if Gmail is empty after SMTP accepts.');
        }

        if ($verificationQueued) {
            $this->line('Verification mail is queued — requires cron queue:work and jobs table. Set EMAIL_VERIFICATION_QUEUE=false for immediate send.');
        }

        if (in_array($mailer, ['log', 'array'], true)) {
            $this->error('MAIL_MAILER='.$mailer.' — messages are NOT sent to the internet.');
            $this->line('Set MAIL_MAILER=smtp and real SMTP credentials, then: php artisan config:clear');

            return self::FAILURE;
        }

        if (! $verification->isOutboundMailReady()) {
            $this->error('Outbound mail is not considered production-ready (from address, host, or mailer).');
            $this->line('Fix .env then: php artisan config:clear');

            return self::FAILURE;
        }

        if ($username !== '' && $from !== '' && ! $this->addressesAlign($username, $from)) {
            $this->warn('MAIL_USERNAME and MAIL_FROM_ADDRESS differ — some hosts block this or Gmail may spam-folder it.');
        }

        $domain = $this->domainFromEmail($from);
        if ($domain !== '') {
            $this->line('');
            $this->line("DNS checks for From domain <fg=cyan>{$domain}</> (SPF TXT on @):");
            $this->checkSpfHint($domain);
        }

        $this->line('');
        $this->info('If mail:test says "sent" but Gmail has nothing:');
        $this->line('  • Run: php artisan mail:test-notification you@gmail.com (same templates as reset/activity mail)');
        $this->line('  • Laravel only confirms SMTP accepted the message — not inbox delivery.');
        $this->line('  • Gmail: Spam, Promotions, All Mail — search: SpinLuck mail test');
        $this->line('  • LiteHost/cPanel: Email → Track Delivery (bounces / deferrals)');
        $this->line('  • Send from webmail (noreply@…) to the same Gmail — if that fails, fix DNS/hosting first.');
        $this->line('  • Enable DKIM + SPF in hosting panel — see docs/EMAIL-GMAIL-SENDER-LOGO.md');

        return self::SUCCESS;
    }

    private function domainFromEmail(string $email): string
    {
        $at = strrpos($email, '@');

        if ($at === false) {
            return '';
        }

        return strtolower(substr($email, $at + 1));
    }

    private function addressesAlign(string $username, string $from): bool
    {
        if (str_contains($username, '@')) {
            return strtolower($username) === strtolower($from);
        }

        return true;
    }

    private function checkSpfHint(string $domain): void
    {
        if (! function_exists('dns_get_record')) {
            $this->warn('  dns_get_record unavailable — check SPF manually in DNS panel.');

            return;
        }

        $records = @dns_get_record($domain, DNS_TXT);

        if (! is_array($records) || $records === []) {
            $this->warn('  No TXT records found (or DNS lookup failed). Add SPF for '.$domain);

            return;
        }

        $spf = null;
        foreach ($records as $row) {
            $txt = $row['txt'] ?? '';
            if (is_string($txt) && stripos($txt, 'v=spf1') === 0) {
                $spf = $txt;
                break;
            }
        }

        if ($spf === null) {
            $this->warn('  No SPF (v=spf1) TXT on '.$domain.' — Gmail often drops or spams unsigned mail.');
        } else {
            $this->line('  SPF: '.$spf);
        }
    }
}
