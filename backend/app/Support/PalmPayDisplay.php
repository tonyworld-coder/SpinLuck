<?php

namespace App\Support;

class PalmPayDisplay
{
    /** Readable amounts inside PalmPay virtual-account holder labels. */
    public static function formatAccountName(?string $name): ?string
    {
        if ($name === null || $name === '') {
            return $name;
        }

        return (string) preg_replace_callback(
            '/(Pay\s+NGN\s+)(\d+(?:\.\d{1,2})?)/i',
            static function (array $matches): string {
                $amount = (float) $matches[2];
                $decimals = str_contains($matches[2], '.') ? 2 : 0;

                return $matches[1].number_format($amount, $decimals);
            },
            $name
        );
    }
}
