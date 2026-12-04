<?php

namespace App\Console\Commands;

use App\Models\Deposit;
use App\Services\PalmPayService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;

class PalmpayDiagnosticsCommand extends Command
{
    protected $signature = 'palmpay:diagnostics';

    protected $description = 'Show PalmPay notify URL, APP_URL, and auto-credit scheduler status';

    public function handle(PalmPayService $palmpay): int
    {
        $this->line('PalmPay auto-funding diagnostics');
        $this->line('--------------------------------');

        $enabled = $palmpay->isConfigured();
        $this->line('PALMPAY_ENABLED + keys: '.($enabled ? 'OK' : 'NOT READY'));
        $this->line('PALMPAY_ENVIRONMENT: '.config('palmpay.environment').' → '.config('palmpay.api_base_url'));

        $open = Deposit::query()
            ->where('gateway', 'palmpay')
            ->whereIn('status', ['pending', 'failed'])
            ->where('created_at', '>=', now()->subHours(72))
            ->count();
        $this->line("Open PalmPay deposits (72h): {$open}");

        $appUrl = (string) config('app.url');
        $this->line('APP_URL: '.$appUrl);

        $override = (string) config('palmpay.payin_notify_url');
        if ($override !== '') {
            $this->line('PALMPAY_PAYIN_NOTIFY_URL (.env): '.$override);
            if (str_contains($override, '/public/')) {
                $this->warn('.env still has /public/ in the URL — fix it, or deploy code that auto-strips it for new orders.');
            }
        } else {
            $this->line('PALMPAY_PAYIN_NOTIFY_URL: (not set — using APP_URL default)');
        }

        $notify = $palmpay->payInNotifyUrl();
        $this->line('Effective pay-in notify URL sent to PalmPay: '.$notify);

        if (str_contains($notify, '/public/')) {
            $this->warn('Effective URL still contains /public/ — PalmPay will get 404.');
        }

        $schedule = Artisan::all()['deposits:reconcile-palmpay'] ?? null;
        $this->line('Command deposits:reconcile-palmpay: '.($schedule ? 'registered' : 'MISSING (deploy latest backend)'));

        $this->line('');
        $this->line('Cron must run every minute from the folder that contains artisan:');
        $this->line('  php artisan schedule:run');
        $this->line('');
        $this->line('After editing .env: php artisan config:clear');
        $this->line('Debug one deposit: php artisan deposits:palmpay-probe PLxxxxxxxx --credit');

        return self::SUCCESS;
    }
}
