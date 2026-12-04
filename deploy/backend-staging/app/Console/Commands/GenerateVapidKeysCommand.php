<?php

namespace App\Console\Commands;

use App\Support\VapidKeyGenerator;
use Illuminate\Console\Command;

class GenerateVapidKeysCommand extends Command
{
    protected $signature = 'spinluck:vapid-keys';

    protected $description = 'Generate VAPID keys for Web Push (add to .env)';

    public function handle(): int
    {
        try {
            $keys = VapidKeyGenerator::create();
        } catch (\Throwable $e) {
            $this->error($e->getMessage());
            $this->line('Run `composer install` in backend/, or use: npx web-push generate-vapid-keys');

            return self::FAILURE;
        }

        $this->info('Add these to your API .env (and rebuild frontend after setting VITE_VAPID_PUBLIC_KEY):');
        $this->newLine();
        $this->line('VAPID_PUBLIC_KEY='.$keys['publicKey']);
        $this->line('VAPID_PRIVATE_KEY='.$keys['privateKey']);
        $this->line('VAPID_SUBJECT=mailto:support@yourdomain.com');

        return self::SUCCESS;
    }
}
