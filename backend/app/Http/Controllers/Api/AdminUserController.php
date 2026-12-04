<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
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

    public function verifyEmail(Request $request, User $user)
    {
        if ($user->role === 'admin') {
            return response()->json(['message' => 'Admin accounts are not listed here.'], 422);
        }

        if ($user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'This player\'s email is already verified.',
                'user' => $user->fresh(['wallet:id,user_id,balance,locked_balance']),
            ]);
        }

        $user->markEmailAsVerified();
        event(new Verified($user));

        Log::info('Admin manually verified player email', [
            'actor_id' => $request->user()->id,
            'target_id' => $user->id,
            'email' => $user->email,
        ]);

        return response()->json([
            'message' => "{$user->name}'s email is now verified. They can use wallet and games without resending mail.",
            'user' => $user->fresh(['wallet:id,user_id,balance,locked_balance']),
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

    public function admins(Request $request)
    {
        $admins = User::query()
            ->where('role', 'admin')
            ->orderBy('id')
            ->get(['id', 'name', 'username', 'email', 'email_verified_at', 'created_at']);

        return response()->json([
            'admins' => $admins,
            'count' => $admins->count(),
        ]);
    }

    public function updateRole(Request $request, User $user)
    {
        $validated = $request->validate([
            'role' => 'required|in:admin,user',
        ]);

        $actor = $request->user();
        $newRole = $validated['role'];

        if ($newRole === 'admin') {
            if ($user->role === 'admin') {
                return response()->json(['message' => 'This account is already an admin.'], 422);
            }

            if (! $user->hasVerifiedEmail()) {
                return response()->json([
                    'message' => 'This player must verify their email before they can be made an admin.',
                ], 422);
            }

            if ($user->is_suspended) {
                return response()->json([
                    'message' => 'Lift suspension before making this player an admin.',
                ], 422);
            }

            $user->update(['role' => 'admin']);

            Log::info('Admin role granted', [
                'actor_id' => $actor->id,
                'target_id' => $user->id,
            ]);

            return response()->json([
                'message' => "{$user->name} is now an admin. They can use admin tools after their next login.",
                'user' => $user->fresh(),
            ]);
        }

        if ($user->role !== 'admin') {
            return response()->json(['message' => 'This account is not an admin.'], 422);
        }

        $adminCount = User::where('role', 'admin')->count();
        if ($adminCount <= 1) {
            return response()->json([
                'message' => 'Cannot remove the last admin. Promote someone else first.',
            ], 422);
        }

        $user->update(['role' => 'user']);
        $user->tokens()->delete();

        Log::info('Admin role revoked', [
            'actor_id' => $actor->id,
            'target_id' => $user->id,
            'self' => $user->id === $actor->id,
        ]);

        if ($user->id === $actor->id) {
            return response()->json([
                'message' => 'You are now a regular player. Sign in again if you need player access.',
                'user' => $user->fresh(),
                'self_demoted' => true,
            ]);
        }

        return response()->json([
            'message' => 'Admin access removed. They have been signed out everywhere.',
            'user' => $user->fresh(),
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
