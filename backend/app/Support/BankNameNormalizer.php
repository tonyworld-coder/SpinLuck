<?php

namespace App\Support;

class BankNameNormalizer
{
    public static function normalize(string $name): string
    {
        $n = mb_strtolower(trim($name));
        $n = preg_replace('/\b(nigeria|nig|plc|limited|ltd|microfinance|bank|mfb|mobile)\b/u', '', $n) ?? $n;
        $n = preg_replace('/[^a-z0-9]/u', '', $n) ?? $n;

        return $n;
    }
}
