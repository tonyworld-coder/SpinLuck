<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminUserController extends Controller
{
    public function index(Request $request)
    {
        $validated = $request->validate([
            'q' => 'nullable|string|max:100',
            'page' => 'nullable|integer|min:1',
        ]);

        $query = $this->playersQuery($validated['q'] ?? null);

        $payload = $query->paginate(25, [
            'id',
            'name',
            'username',
            'email',
            'phone',
            'email_verified_at',
            'is_suspended',
            'created_at',
            'referral_code',
        ])->toArray();

        $payload['wallet_balance_total'] = $this->playerWalletBalanceTotal();

        return response()->json($payload);
    }

    public function export(Request $request): StreamedResponse
    {
        $validated = $request->validate([
            'q' => 'nullable|string|max:100',
        ]);

        $rows = $this->playersQuery($validated['q'] ?? null)
            ->limit(5000)
            ->get([
                'id',
                'name',
                'username',
                'email',
                'phone',
                'email_verified_at',
                'is_suspended',
                'created_at',
                'referral_code',
            ]);

        $filename = 'spinluck-players-'.now()->format('Y-m-d-His').'.csv';

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'id',
                'name',
                'username',
                'email',
                'phone',
                'email_verified',
                'suspended',
                'referral_code',
                'joined_at',
            ]);

            foreach ($rows as $user) {
                fputcsv($out, [
                    $user->id,
                    $user->name,
                    $user->username,
                    $user->email,
                    $user->phone,
                    $user->email_verified_at ? 'yes' : 'no',
                    $user->is_suspended ? 'yes' : 'no',
                    $user->referral_code,
                    $user->created_at?->toIso8601String(),
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function show(User $user)
    {
        if ($user->role === 'admin') {
            return response()->json(['message' => 'Admin profile is not listed here.'], 404);
        }

        $user->load(['wallet:id,user_id,balance,locked_balance']);

        return response()->json([
            'user' => $user,
            'stats' => [
                'games_played' => $user->gamePlayers()->count(),
                'deposits_success' => (float) $user->deposits()->where('status', 'success')->sum('amount'),
                'withdrawals_count' => $user->withdrawals()->count(),
                'referrals_count' => $user->referrals()->count(),
            ],
        ]);
    }

    public function updateSuspension(Request $request, User $user)
    {
        if ($user->role === 'admin') {
            return response()->json(['message' => 'Cannot suspend an admin account.'], 422);
        }

        $validated = $request->validate([
            'suspended' => 'required|boolean',
        ]);

        $user->update(['is_suspended' => $validated['suspended']]);

        if ($validated['suspended']) {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => $validated['suspended']
                ? 'Player suspended and signed out everywhere.'
                : 'Player suspension lifted.',
            'user' => $user->fresh(['wallet:id,user_id,balance,locked_balance']),
        ]);
    }

    private function playersQuery(?string $search)
    {
        $query = User::query()
            ->with(['wallet:id,user_id,balance,locked_balance'])
            ->where('role', 'user')
            ->latest('id');

        if (! empty($search)) {
            $term = '%'.addcslashes($search, '%_').'%';
            $query->where(function ($q) use ($term) {
                $q->where('name', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhere('username', 'like', $term)
                    ->orWhere('phone', 'like', $term);
            });
        }

        return $query;
    }

    private function playerWalletBalanceTotal(): float
    {
        return Wallet::sumPlayerBalances();
    }
}
