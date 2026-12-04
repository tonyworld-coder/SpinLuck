<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Str;

class ReferralCodeService
{
    public function generateUnique(): string
    {
        do {
            $code = strtoupper(Str::random(8));
        } while (User::where('referral_code', $code)->exists());

        return $code;
    }

    public function resolveReferrer(?string $code): ?User
    {
        if (! $code || ! is_string($code)) {
            return null;
        }

        $normalized = strtoupper(trim($code));

        if ($normalized === '') {
            return null;
        }

        return User::where('referral_code', $normalized)
            ->where('role', 'user')
            ->first();
    }
}
