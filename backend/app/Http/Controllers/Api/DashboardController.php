<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\FeatureLoveVote;
use App\Models\Game;
use App\Models\GamePlayer;
use App\Models\User;
use App\Models\Wallet;
use App\Services\MultiSeatLobbyService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class DashboardController extends Controller
{
    public function stats(Request $request)
    {
        $user = $request->user();

        $totalDeposits = $user->deposits()
            ->where('status', 'success')
            ->sum('amount');

        $totalWinnings = $user->transactions()
            ->whereIn('type', ['winning', 'runner_up', 'game_win', 'game_runner_up'])
            ->where('status', 'success')
            ->sum('amount');

        $gamesPlayed = $user->gamePlayers()->count();

        $liveGames = Game::query()
            ->whereIn('status', ['waiting', 'lobby_open', 'countdown', 'starting', 'running'])
            ->latest()
            ->limit(10)
            ->get([
                'id',
                'title',
                'status',
                'is_duel',
                'countdown_seconds',
                'countdown_started_at',
                'join_deadline_at',
                'starts_at',
                'pre_start_seconds',
                'players_joined',
                'max_players',
                'entry_fee',
            ]);

        $seatCounts = GamePlayer::query()
            ->where('user_id', $user->id)
            ->whereIn('game_id', $liveGames->pluck('id'))
            ->selectRaw('game_id, COUNT(*) as seat_count')
            ->groupBy('game_id')
            ->pluck('seat_count', 'game_id');

        $multiSeat = app(MultiSeatLobbyService::class);

        $liveGamesPayload = $liveGames->map(fn (Game $game) => [
            'id' => $game->id,
            'title' => $game->title,
            'status' => $game->status,
            'is_duel' => (bool) $game->is_duel,
            'countdown_seconds' => $game->countdown_seconds,
            'countdown_started_at' => $game->countdown_started_at,
            'join_deadline_at' => $game->join_deadline_at,
            'starts_at' => $game->starts_at,
            'pre_start_seconds' => $game->pre_start_seconds,
            'players_joined' => $game->players_joined,
            'max_players' => $game->max_players,
            'entry_fee' => $game->entry_fee,
            'joined' => ((int) ($seatCounts[$game->id] ?? 0)) > 0,
            'my_seat_count' => (int) ($seatCounts[$game->id] ?? 0),
            'allow_multi_seat' => $multiSeat->supports($game),
        ])->values();

        $recentGames = Game::query()
            ->select(
                'id',
                'title',
                'entry_fee',
                'max_players',
                'stages',
                'winner_count',
                'runner_up_count',
                'status',
                'ended_at',
                'cancellation_reason',
            )
            ->whereIn('status', ['completed', 'cancelled'])
            ->whereHas('players', fn ($q) => $q->where('user_id', $user->id))
            ->with([
                'players' => fn ($q) => $q
                    ->where('user_id', $user->id)
                    ->select('id', 'game_id', 'user_id', 'result'),
            ])
            ->latest('ended_at')
            ->limit(3)
            ->get()
            ->map(fn (Game $game) => [
                'game_id' => $game->id,
                'title' => $game->title,
                'status' => $game->status,
                'entry_fee' => $game->entry_fee,
                'max_players' => $game->max_players,
                'stages' => $game->stages,
                'runner_up_count' => $game->runner_up_count,
                'winner_count' => $game->winner_count,
                'ended_at' => $game->ended_at,
                'result' => $game->players->first()?->result,
                'cancellation_reason' => $game->cancellation_reason,
            ])
            ->values();

        $communityPlayers = (int) Cache::remember('dashboard:registered_players', 300, function () {
            return User::query()->where('role', 'user')->count();
        });

        $payload = [
            'wallet_balance' => $user->wallet?->balance ?? 0,
            'available_balance' => $user->wallet?->availableBalance() ?? 0,
            'locked_balance' => $user->wallet?->locked_balance ?? 0,
            'total_deposits' => $totalDeposits,
            'total_winnings' => $totalWinnings,
            'games_played' => $gamesPlayed,
            'live_games' => $liveGamesPayload,
            'recent_games' => $recentGames,
            'community_players' => $communityPlayers,
        ];

        if ($user->role === 'admin') {
            $payload['player_wallets_balance_total'] = Wallet::sumPlayerBalances();
            $payload['users_total'] = User::query()->where('role', 'user')->count();
        }

        return response()->json($payload);
    }

    public function featureLoves(Request $request)
    {
        $keys = FeatureLoveVote::ALLOWED_KEYS;

        $counts = FeatureLoveVote::query()
            ->whereIn('feature_key', $keys)
            ->selectRaw('feature_key, count(*) as total')
            ->groupBy('feature_key')
            ->pluck('total', 'feature_key');

        $payloadCounts = [];

        foreach ($keys as $key) {
            $payloadCounts[$key] = (int) ($counts[$key] ?? 0);
        }

        $mine = FeatureLoveVote::query()
            ->where('user_id', $request->user()->id)
            ->whereIn('feature_key', $keys)
            ->pluck('feature_key')
            ->values();

        return response()->json([
            'counts' => $payloadCounts,
            'mine' => $mine,
        ]);
    }

    public function toggleFeatureLove(Request $request)
    {
        $validated = $request->validate([
            'feature_key' => 'required|string|max:64|in:'.implode(',', FeatureLoveVote::ALLOWED_KEYS),
        ]);

        $key = $validated['feature_key'];
        $userId = $request->user()->id;

        $existing = FeatureLoveVote::query()
            ->where('user_id', $userId)
            ->where('feature_key', $key)
            ->first();

        if ($existing) {
            $existing->delete();
            $loved = false;
        } else {
            FeatureLoveVote::create([
                'user_id' => $userId,
                'feature_key' => $key,
            ]);
            $loved = true;
        }

        $count = FeatureLoveVote::query()->where('feature_key', $key)->count();

        return response()->json([
            'feature_key' => $key,
            'loved' => $loved,
            'count' => $count,
        ]);
    }
}
