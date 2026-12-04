<?php

namespace App\Services;

use App\Models\ShopOrder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ShopOrderPaymentService
{
    public function markPaid(ShopOrder $order, string $source = 'verify'): bool
    {
        if ($order->status === 'paid') {
            return false;
        }

        return (bool) DB::transaction(function () use ($order, $source) {
            $locked = ShopOrder::query()->whereKey($order->id)->lockForUpdate()->first();

            if (! $locked || $locked->status === 'paid') {
                return false;
            }

            $locked->update([
                'status' => 'paid',
                'paid_at' => now(),
            ]);

            Log::info('Shop order paid', [
                'reference' => $locked->reference,
                'source' => $source,
            ]);

            return true;
        });
    }
}
