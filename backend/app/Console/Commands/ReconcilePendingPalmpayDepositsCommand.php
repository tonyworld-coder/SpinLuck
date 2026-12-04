<?php

namespace App\Console\Commands;

use App\Models\Deposit;
use App\Services\PalmPayDepositReconciler;
use App\Services\PalmPayService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class ReconcilePendingPalmpayDepositsCommand extends Command
{
    protected $signature = 'deposits:reconcile-palmpay {--reference= : Only this PL... reference}';

    protected $description = 'Query PalmPay for unpaid PalmPay deposits and credit wallets when payment succeeded';

    public function handle(PalmPayService $palmpay, PalmPayDepositReconciler $reconciler): int
    {
        try {
            return $this->runReconcile($palmpay, $reconciler);
        } catch (\Throwable $e) {
            $this->error('deposits:reconcile-palmpay failed: '.$e->getMessage());
            Log::error('deposits:reconcile-palmpay command crashed', [
                'exception' => $e::class,
                'message' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
            ]);

            return self::FAILURE;
        }
    }

    protected function runReconcile(PalmPayService $palmpay, PalmPayDepositReconciler $reconciler): int
    {
        if (! class_exists(\App\Support\PalmPayPayInOrder::class)) {
            $this->error('Missing app/Support/PalmPayPayInOrder.php — run: composer install --no-dev --optimize-autoloader');

            return self::FAILURE;
        }

        if (! $palmpay->isConfigured()) {
            $this->warn('PalmPay not configured — skipping.');

            return self::SUCCESS;
        }

        $credited = 0;
        $checked = 0;
        $reference = $this->option('reference');
        $verbose = $this->output->isVerbose() || (is_string($reference) && $reference !== '');

        $query = Deposit::query()
            ->where('gateway', 'palmpay')
            ->whereIn('status', ['pending', 'failed'])
            ->where('created_at', '>=', now()->subHours(72))
            ->orderByDesc('id');

        if (is_string($reference) && $reference !== '') {
            $query->where('reference', $reference);
        } else {
            // Avoid cron timeouts when many open deposits backlog PalmPay API calls.
            $query->limit(20);
        }

        $deposits = $query->get();

        foreach ($deposits as $deposit) {
            $checked++;

            try {
                $result = $reconciler->reconcileFromProvider(
                    $deposit,
                    'Wallet funding via PalmPay (scheduled sync)',
                );
            } catch (\Throwable $e) {
                Log::error('PalmPay reconcile deposit failed', [
                    'reference' => $deposit->reference,
                    'message' => $e->getMessage(),
                ]);

                if ($verbose) {
                    $this->error("{$deposit->reference}: {$e->getMessage()}");
                }

                continue;
            }

            if ($verbose) {
                $statusHint = isset($result['palmpay_status'])
                    ? ' PalmPay='.($result['palmpay_status_label'] ?? $result['palmpay_status'])
                    : '';
                $this->line("{$deposit->reference}: {$result['message']}{$statusHint}");
            }

            if (($result['credited'] ?? false) === true) {
                $credited++;
                $this->info("Credited {$deposit->reference}");
            }
        }

        if ($verbose || $credited > 0) {
            $this->info("Checked {$checked} deposit(s), credited {$credited}.");
        }

        if ($checked > 0 && $credited === 0) {
            Log::info('PalmPay reconcile: no credits this run', [
                'checked' => $checked,
                'hint' => 'Run deposits:palmpay-probe PL... on a paid deposit',
            ]);
        }

        return self::SUCCESS;
    }
}
