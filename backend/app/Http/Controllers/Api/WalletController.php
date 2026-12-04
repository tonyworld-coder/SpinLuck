<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class WalletController extends Controller
{
    public function balance(Request $request)
    {
        $wallet = $request->user()->wallet;

        return response()
            ->json([
                'available_balance' => $wallet?->availableBalance() ?? 0,
                'balance' => $wallet?->balance ?? 0,
                'locked_balance' => $wallet?->locked_balance ?? 0,
            ])
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    public function index(Request $request)
    {
        $user = $request->user();
        $wallet = $user->wallet;
        $perPage = min(max((int) $request->query('per_page', 10), 1), 50);
        $depositsPage = max((int) $request->query('deposits_page', 1), 1);
        $withdrawalsPage = max((int) $request->query('withdrawals_page', 1), 1);

        return response()
            ->json([
                'balance' => $wallet?->balance ?? 0,
                'locked_balance' => $wallet?->locked_balance ?? 0,
                'available_balance' => $wallet?->availableBalance() ?? 0,
                'deposits' => $user->deposits()
                    ->latest()
                    ->paginate($perPage, ['*'], 'deposits_page', $depositsPage),
                'withdrawals' => $user->withdrawals()
                    ->latest()
                    ->paginate($perPage, ['*'], 'withdrawals_page', $withdrawalsPage),
            ])
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
}
