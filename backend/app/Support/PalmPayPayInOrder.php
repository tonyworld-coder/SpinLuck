<?php

namespace App\Support;

class PalmPayPayInOrder
{
    /**
     * @param  array<string, mixed>  $order
     */
    public static function orderStatus(array $order): int
    {
        $raw = $order['orderStatus'] ?? $order['order_status'] ?? $order['status'] ?? 0;

        return (int) $raw;
    }

    /**
     * @param  array<string, mixed>  $order
     */
    public static function amountKobo(array $order): int
    {
        foreach (['amount', 'orderAmount', 'payAmount'] as $key) {
            if (! isset($order[$key])) {
                continue;
            }

            $value = (int) $order[$key];

            if ($value > 0) {
                return $value;
            }
        }

        return 0;
    }

    public static function statusLabel(int $orderStatus): string
    {
        return match ($orderStatus) {
            0 => 'unpaid',
            1 => 'paying',
            2 => 'success',
            3 => 'fail',
            4 => 'closed',
            5 => 'required_capture',
            default => 'unknown',
        };
    }
}
