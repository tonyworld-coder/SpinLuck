<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Game;
use App\Models\GamePlayer;
use App\Services\DuelLobbyHelper;
use App\Services\DuelMatchService;
use App\Services\DuelSettingsService;
use App\Services\GameLobbyService;
use Illuminate\Http\Request;
use RuntimeException;

class DuelController extends Controller
{
    public function __construct(
        protected DuelMatchService $duelMatch,
        protected DuelSettingsService $duelSettings,
    ) {}

    public function config()
    {
        return response()->json($this->duelSettings->getPublicConfig());
    }

    public function waiting(Request $request)
    {
        if (! $this->duelSettings->isVisibleToPlayers()) {
            return response()->json(['waiting' => [], 'my_waiting_game_id' => null]);
        }

        $stakes = $this->duelSettings->normalizeStakes(
            $this->duelSettings->getSettings()['stakes'] ?? [100]
        );
        $entryFee = $request->query('entry_fee');

        $query = Game::query()
            ->select('id', 'title', 'entry_fee', 'players_joined', 'max_players', 'status', 'join_deadline_at', 'created_at')
            ->where('is_duel', true)
            ->whereIn('entry_fee', $stakes)
            ->whereIn('status', GameLobbyService::OPEN_STATUSES)
            ->where('players_joined', 1)
            ->where('join_deadline_at', '>', now())
            ->with(['houseSlots' => fn ($q) => $q->where('stage', 1)->orderBy('house_number')])
            ->orderBy('created_at');

        if ($entryFee !== null && $entryFee !== '') {
            try {
                $normalizedFee = $this->duelSettings->assertStakeAllowed((float) $entryFee);
            } catch (RuntimeException) {
                return response()->json([
                    'waiting' => [],
                    'waiting_summaries' => [],
                    'my_waiting_game_id' => null,
                    'my_active_game_id' => null,
                    'joinable_house_numbers' => [1, 2],
                    'occupied_house_numbers' => [],
                ]);
            }

            $query->whereEntryFee($normalizedFee);
        }

        $games = $query->limit(20)->get();

        $myWaitingId = null;
        $myActiveGameId = null;
        $user = $request->user();

        if ($user) {
            $myWaitingId = GamePlayer::query()
                ->where('user_id', $user->id)
                ->whereHas('game', function ($q) use ($stakes) {
                    $q->where('is_duel', true)
                        ->whereIn('entry_fee', $stakes)
                        ->whereIn('status', GameLobbyService::OPEN_STATUSES)
                        ->where('players_joined', 1);
                })
                ->value('game_id');

            $myActiveGameId = GamePlayer::query()
                ->where('user_id', $user->id)
                ->whereHas('game', function ($q) use ($stakes) {
                    $q->where('is_duel', true)
                        ->whereIn('entry_fee', $stakes)
                        ->whereNotIn('status', ['completed', 'cancelled']);
                })
                ->orderByDesc('id')
                ->value('game_id');
        }

        $joinableHouseNumbers = DuelLobbyHelper::joinableHouseNumbers($games);
        $occupiedHouseNumbers = DuelLobbyHelper::occupiedHouseNumbersForMatchmaking($games);

        $waitingSummaries = $games->map(function (Game $game) {
            $takenColors = [];

            foreach ($game->houseSlots as $slot) {
                if ((int) $slot->current_players > 0 || $slot->status !== 'open') {
                    $takenColors[] = [
                        'house_number' => (int) $slot->house_number,
                        'name' => $slot->house_name,
                        'color' => $slot->color,
                    ];
                }
            }

            $duelColors = $game->houseSlots
                ->where('stage', 1)
                ->sortBy('house_number')
                ->values()
                ->map(fn ($slot) => [
                    'house_number' => (int) $slot->house_number,
                    'name' => $slot->house_name,
                    'color' => $slot->color,
                ])
                ->all();

            return [
                'id' => $game->id,
                'entry_fee' => (float) $game->entry_fee,
                'created_at' => $game->created_at?->toIso8601String(),
                'taken_colors' => $takenColors,
                'duel_colors' => $duelColors,
            ];
        })->values();

        return response()->json([
            'waiting' => $games,
            'waiting_summaries' => $waitingSummaries,
            'my_waiting_game_id' => $myWaitingId,
            'my_active_game_id' => $myActiveGameId,
            'joinable_house_numbers' => $joinableHouseNumbers,
            'occupied_house_numbers' => $occupiedHouseNumbers,
        ]);
    }

    public function match(Request $request)
    {
        if (! $this->duelSettings->isVisibleToPlayers()) {
            return response()->json(['message' => '2-Man Spin is not available right now.'], 403);
        }

        $validated = $request->validate([
            'house_number' => 'required|integer|min:1|max:2',
            'entry_fee' => 'nullable|numeric',
        ]);

        try {
            $defaultStake = $this->duelSettings->normalizeStakes(
                $this->duelSettings->getSettings()['stakes'] ?? [100]
            )[0];

            $entryFee = isset($validated['entry_fee'])
                ? $this->duelSettings->assertStakeAllowed((float) $validated['entry_fee'])
                : $this->duelSettings->assertStakeAllowed($defaultStake);

            $this->duelSettings->assertHouseAllowed((int) $validated['house_number']);

            $result = $this->duelMatch->match(
                $request->user(),
                (int) $validated['house_number'],
                $entryFee,
            );
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $game = $result['game'];
        $game->loadMissing(['houseSlots' => fn ($q) => $q->where('stage', 1)->orderBy('house_number')]);

        $result['duel_colors'] = $game->houseSlots
            ->map(fn ($slot) => [
                'house_number' => (int) $slot->house_number,
                'name' => $slot->house_name,
                'color' => $slot->color,
            ])
            ->values()
            ->all();

        $result['my_player'] = GamePlayer::query()
            ->where('game_id', $game->id)
            ->where('user_id', $request->user()->id)
            ->first();

        return response()->json($result, 201);
    }
}
