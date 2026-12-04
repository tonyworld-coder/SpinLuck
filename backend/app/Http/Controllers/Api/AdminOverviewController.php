<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Deposit;
use App\Models\Game;
use App\Models\User;
use App\Models\Wallet;
use App\Models\Withdrawal;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

class AdminOverviewController extends Controller
{
    /** Extra Paystack float per 100 registered players (minimum one block). */
    public const PAYSTACK_BUFFER_PER_100_PLAYERS = 10_000;

    public const PLAYERS_PER_BUFFER_BLOCK = 100;

    public function __invoke()
    {
        return response()->json(
            Cache::remember('admin:overview:v8', 30, fn () => $this->buildOverview())
        );
    }

    private function buildOverview(): array
    {
        $now = Carbon::now();
        $sevenDaysAgo = $now->copy()->subDays(7);
        $startOfToday = $now->copy()->startOfDay();

        $playersQuery = User::query()->where('role', 'user');

        $walletAgg = Wallet::query()
            ->join('users', 'users.id', '=', 'wallets.user_id')
            ->where('users.role', 'user')
            ->selectRaw(
                'COALESCE(SUM(wallets.balance), 0) as balance_total, COALESCE(SUM(wallets.locked_balance), 0) as locked_total'
            )
            ->first();

        $playerBalanceTotal = Wallet::sumPlayerBalances();
        $playerLockedTotal = (float) ($walletAgg->locked_total ?? 0);
        $usersTotal = (clone $playersQuery)->count();
        $pendingWithdrawalAmount = (float) Withdrawal::query()
            ->whereIn('status', ['pending', 'processing'])
            ->sum('amount');

        $bufferBlocks = max(1, (int) ceil($usersTotal / self::PLAYERS_PER_BUFFER_BLOCK));
        $operationalBuffer = $bufferBlocks * self::PAYSTACK_BUFFER_PER_100_PLAYERS;
        // Paystack Transfers need this in the Paystack wallet (not full player liability — T+1 payouts go to bank).
        $paystackFloatRecommended = $operationalBuffer + $pendingWithdrawalAmount;

        return [
            'users_total' => $usersTotal,
            'users_new_7d' => (clone $playersQuery)->where('created_at', '>=', $sevenDaysAgo)->count(),
            'deposits_today' => (float) Deposit::query()
                ->where('status', 'success')
                ->where('created_at', '>=', $startOfToday)
                ->sum('amount'),
            'deposits_7d' => (float) Deposit::query()
                ->where('status', 'success')
                ->where('created_at', '>=', $sevenDaysAgo)
                ->sum('amount'),
            'withdrawals_pending' => Withdrawal::whereIn('status', ['pending', 'processing'])->count(),
            'withdrawals_pending_amount' => $pendingWithdrawalAmount,
            'player_wallets_balance_total' => $playerBalanceTotal,
            'player_wallets_locked_total' => $playerLockedTotal,
            'player_wallets_available_total' => max(0, $playerBalanceTotal - $playerLockedTotal),
            'paystack_buffer_per_100_players' => self::PAYSTACK_BUFFER_PER_100_PLAYERS,
            'paystack_buffer_blocks' => $bufferBlocks,
            'paystack_operational_buffer' => (float) $operationalBuffer,
            'paystack_float_recommended' => (float) $paystackFloatRecommended,
            /** @deprecated Same as paystack_float_recommended (kept for older admin builds). */
            'paystack_recommended_minimum' => (float) $paystackFloatRecommended,
            /** Player liability: settlement bank + Paystack should cover this together. */
            'total_liquidity_for_players' => (float) $playerBalanceTotal,
            'withdrawals_failed_7d' => Withdrawal::where('status', 'failed')
                ->where('updated_at', '>=', $sevenDaysAgo)
                ->count(),
            'games_active' => Game::whereIn('status', ['lobby_open', 'countdown', 'starting', 'running'])->count(),
            'games_completed_today' => Game::where('status', 'completed')
                ->where('ended_at', '>=', $startOfToday)
                ->count(),
            'platform_revenue_total' => Game::sumPlatformRevenue(),
            'platform_revenue_today' => Game::sumPlatformRevenue($startOfToday),
            'platform_revenue_7d' => Game::sumPlatformRevenue($sevenDaysAgo),
        ];
    }
}
