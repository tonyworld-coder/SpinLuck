<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Game;
use App\Models\GamePlayer;
use App\Models\Transaction;
use App\Models\User;
use App\Services\AchievementService;
use App\Services\ReferralCodeService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class CommunityController extends Controller
{
    public function activeAnnouncement()
    {
        $payload = Cache::remember('community:active_announcement:v1', 45, function () {
            $announcement = Announcement::query()
                ->currentlyActive()
                ->latest()
                ->first([
                    'id',
                    'title',
                    'body',
                    'tone',
                    'starts_at',
                    'ends_at',
                ]);

            return ['announcement' => $announcement];
        });

        return response()->json($payload);
    }

    public function leaderboard(Request $request)
    {
        $page = max(1, (int) $request->query('page', 1));
        $perPage = 5;

        $cached = Cache::remember('community:leaderboard:v3', 45, function () {
            return $this->buildLeaderboardPayload(50);
        });

        $all = array_values($cached['leaderboard'] ?? []);
        $total = count($all);
        $lastPage = max(1, (int) ceil($total / $perPage));
        $page = min($page, $lastPage);
        $offset = ($page - 1) * $perPage;

        return response()->json([
            'leaderboard' => array_slice($all, $offset, $perPage),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'last_page' => $lastPage,
            ],
            'recent_wins' => $cached['recent_wins'],
        ]);
    }

    private function buildLeaderboardPayload(int $limit = 50): array
    {
        $winTypes = ['winning', 'runner_up', 'game_win', 'game_runner_up'];

        $topWinners = Transaction::query()
            ->select('user_id', DB::raw('SUM(amount) as total_won'))
            ->whereIn('type', $winTypes)
            ->where('status', 'success')
            ->where('created_at', '>=', now()->subDays(30))
            ->groupBy('user_id')
            ->orderByDesc('total_won')
            ->limit($limit)
            ->get();

        $userIds = $topWinners->pluck('user_id');

        $users = User::whereIn('id', $userIds)
            ->get(['id', 'username'])
            ->keyBy('id');

        $leaderboard = $topWinners->map(function ($row) use ($users) {
            $user = $users->get($row->user_id);

            return [
                'username' => $user?->username ?? 'player',
                'total_won' => (float) $row->total_won,
            ];
        })->values();

        $recentWins = GamePlayer::query()
            ->select('game_players.*')
            ->with([
                'user:id,username',
                'game:id,title,ended_at,entry_fee,status',
            ])
            ->join('games', 'games.id', '=', 'game_players.game_id')
            ->where('game_players.result', 'winner')
            ->where('games.status', 'completed')
            ->orderByDesc('games.ended_at')
            ->limit(12)
            ->get()
            ->map(fn (GamePlayer $gp) => [
                'username' => $gp->user?->username ?? 'player',
                'game_title' => $gp->game?->title,
                'ended_at' => $gp->game?->ended_at,
                'entry_fee' => $gp->game?->entry_fee,
            ])
            ->values();

        return [
            'leaderboard' => $leaderboard->all(),
            'recent_wins' => $recentWins->all(),
        ];
    }

    public function referral(Request $request, ReferralCodeService $referrals)
    {
        $user = $request->user();

        if (! $user->referral_code) {
            $user->update([
                'referral_code' => $referrals->generateUnique(),
            ]);
            $user->refresh();
        }

        $base = rtrim(config('app.frontend_url'), '/');
        $link = $base.'/register?ref='.urlencode($user->referral_code);

        $referralsCount = User::where('referred_by_user_id', $user->id)->count();

        $shareText = 'Join me on SpinLuck — spin, play, and win. Sign up with my link: '.$link;

        return response()->json([
            'referral_code' => $user->referral_code,
            'referral_link' => $link,
            'referrals_count' => $referralsCount,
            'referral_bonus_coming_soon' => true,
            'referral_bonus_message' => 'Cash rewards for referrals are coming soon — keep sharing your link!',
            'whatsapp_share_url' => 'https://wa.me/?text='.rawurlencode($shareText),
        ]);
    }

    public function playerInsights(Request $request)
    {
        $user = $request->user();
        $winTypes = ['winning', 'runner_up', 'game_win', 'game_runner_up'];

        $gamesWeek = GamePlayer::where('user_id', $user->id)
            ->where('created_at', '>=', now()->subDays(7))
            ->count();

        $wins = GamePlayer::where('user_id', $user->id)->where('result', 'winner')->count();
        $gamesPlayed = GamePlayer::where('user_id', $user->id)->count();
        $winRate = $gamesPlayed > 0 ? round(($wins / $gamesPlayed) * 100, 1) : 0;

        $totalWon30 = (float) Transaction::where('user_id', $user->id)
            ->whereIn('type', $winTypes)
            ->where('status', 'success')
            ->where('created_at', '>=', now()->subDays(30))
            ->sum('amount');

        $rank = $this->leaderboardRank($user->id);

        return response()->json([
            'games_this_week' => $gamesWeek,
            'games_played' => $gamesPlayed,
            'wins' => $wins,
            'win_rate_percent' => $winRate,
            'total_won_30d' => $totalWon30,
            'leaderboard_rank_30d' => $rank,
        ]);
    }

    public function achievements(Request $request, AchievementService $achievements)
    {
        return response()->json([
            'achievements' => $achievements->catalogForUser($request->user()),
        ]);
    }

    public function publicFeed()
    {
        $payload = Cache::remember('community:public_feed:v1', 45, function () {
            return $this->buildPublicFeedPayload();
        });

        return response()->json($payload);
    }

    private function buildPublicFeedPayload(): array
    {
        $completed = Game::query()
            ->select('id', 'title', 'entry_fee', 'ended_at', 'players_joined')
            ->where('status', 'completed')
            ->whereNotNull('ended_at')
            ->latest('ended_at')
            ->limit(8)
            ->get();

        $gameIds = $completed->pluck('id');

        $winners = GamePlayer::query()
            ->with('user:id,username')
            ->whereIn('game_id', $gameIds)
            ->where('result', 'winner')
            ->get()
            ->groupBy('game_id');

        $feed = $completed->map(function (Game $game) use ($winners) {
            $winner = $winners->get($game->id)?->first();

            return [
                'game_id' => $game->id,
                'title' => $game->title,
                'entry_fee' => $game->entry_fee,
                'ended_at' => $game->ended_at,
                'players_joined' => $game->players_joined,
                'winner_username' => $winner?->user?->username,
            ];
        })->values();

        return ['feed' => $feed];
    }

    private function leaderboardRank(int $userId): ?int
    {
        $winTypes = ['winning', 'runner_up', 'game_win', 'game_runner_up'];

        $totals = Transaction::query()
            ->select('user_id', DB::raw('SUM(amount) as total_won'))
            ->whereIn('type', $winTypes)
            ->where('status', 'success')
            ->where('created_at', '>=', now()->subDays(30))
            ->groupBy('user_id')
            ->orderByDesc('total_won')
            ->pluck('total_won', 'user_id');

        if (! $totals->has($userId)) {
            return null;
        }

        $position = 1;

        foreach ($totals as $id => $total) {
            if ((int) $id === $userId) {
                return $position;
            }

            $position++;
        }

        return null;
    }
}
