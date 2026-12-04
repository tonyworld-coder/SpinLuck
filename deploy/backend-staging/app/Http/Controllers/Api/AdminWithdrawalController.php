<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessPalmPayWithdrawalJob;
use App\Jobs\ProcessPaystackWithdrawalJob;
use App\Models\Withdrawal;
use App\Services\WithdrawalSettlementService;
use Illuminate\Http\Request;

class AdminWithdrawalController extends Controller
{
    public function index(Request $request)
    {
        $query = Withdrawal::with(['user', 'bankAccount'])->latest();

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        return $query->paginate(30);
    }

    public function pendingCount()
    {
        return response()->json([
            'count' => Withdrawal::whereIn('status', ['pending', 'processing'])->count(),
        ]);
    }

    /** Retry payout transfer (pending stuck or failed). */
    public function retry(Withdrawal $withdrawal)
    {
        if (! in_array($withdrawal->status, ['pending', 'failed'], true)) {
            return response()->json([
                'message' => 'Only pending or failed withdrawals can be retried.',
            ], 422);
        }

        if ($withdrawal->payout_gateway === 'palmpay') {
            ProcessPalmPayWithdrawalJob::dispatch($withdrawal->id);

            return response()->json([
                'message' => 'PalmPay transfer queued.',
                'withdrawal' => $withdrawal->fresh(),
            ]);
        }

        ProcessPaystackWithdrawalJob::dispatch($withdrawal->id);

        return response()->json([
            'message' => 'Paystack transfer queued.',
            'withdrawal' => $withdrawal->fresh(),
        ]);
    }

    public function reject(Withdrawal $withdrawal, WithdrawalSettlementService $settlement)
    {
        try {
            $settlement->markRejected($withdrawal, 'Rejected by admin');
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Withdrawal rejected. Funds unlocked.',
            'withdrawal' => $withdrawal->fresh(),
        ]);
    }
}
