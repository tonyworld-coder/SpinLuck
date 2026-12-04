<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\RunGameEngineJob;
use App\Jobs\RunGameStageJob;
use App\Models\Game;
use App\Models\GameEntry;
use App\Models\GameHouse;
use App\Models\GameJourney;
use App\Models\GamePlan;
use App\Models\GamePlayer;
use App\Services\GameCancellationService;
use App\Services\GameJoinService;
use App\Services\GameLobbyService;
use App\Services\GameNotificationService;
use App\Services\GameService;
use App\Services\LobbyFinalizationService;
use App\Services\HouseColorService;
use App\Services\MultiSeatLobbyService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class GameController extends Controller
{
    private const LOBBY_RECENT_HOURS = 48;

    public function __construct(
        protected GameService $gameService,
        protected LobbyFinalizationService $lobbyFinalization,
        protected GameLobbyService $lobby,
        protected GameNotificationService $notifications,
        protected GameCancellationService $cancellation,
        protected GameJoinService $gameJoin,
        protected MultiSeatLobbyService $multiSeat,
    ) {}

    public function index(Request $request)
    {
        $section = $request->query('section', 'lobby');
        $perPage = min(max((int) $request->query('per_page', 10), 1), 50);

        $query = Game::with($this->activeGameRelations())->latest();

        if ($section === 'active') {
            $query->whereIn('status', ['waiting', 'lobby_open', 'countdown', 'starting', 'running']);

            return $query->paginate(min($perPage, 50));
        }

        if ($section === 'recent') {
            $query->select($this->lobbyCardColumns())
                ->whereIn('status', ['completed', 'cancelled'])
                ->where('ended_at', '>=', $this->lobbyRecentSince());

            return $query->paginate($perPage);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        } else {
            $query->where(function ($q) {
                $q->whereIn('status', ['waiting', 'lobby_open', 'countdown', 'starting', 'running'])
                    ->orWhere(function ($q2) {
                        $q2->whereIn('status', ['completed', 'cancelled'])
                            ->where('ended_at', '>=', $this->lobbyRecentSince());
                    });
            });
        }

        return $query->paginate($perPage);
    }

    public function lobby(Request $request)
    {
        // Finalization runs via `schedule:work` / games:finalize-lobbies — not on
        // every lobby read (that blocked the API and caused request timeouts).
        $scope = $request->query('scope', 'full');

        if ($scope === 'active') {
            $this->dispatchDueGameEngines();

            $active = Game::query()
                ->with($this->activeGameRelations())
                ->whereIn('status', ['waiting', 'lobby_open', 'countdown', 'starting', 'running'])
                ->latest()
                ->limit(50)
                ->get();

            $active = $this->appendJoinsLastHour($active);

            return response()->json([
                'active' => $this->appendPlayerLobbyFlags($active, $request->user()),
            ]);
        }

        $recentPage = max((int) $request->query('recent_page', 1), 1);
        $recentPerPage = min(max((int) $request->query('recent_per_page', 5), 1), 50);

        $active = Game::query()
            ->with($this->activeGameRelations())
            ->whereIn('status', ['waiting', 'lobby_open', 'countdown', 'starting', 'running'])
            ->latest()
            ->limit(50)
            ->get();

        $recent = Game::query()
            ->select($this->lobbyCardColumns())
            ->whereIn('status', ['completed', 'cancelled'])
            ->where('ended_at', '>=', $this->lobbyRecentSince())
            ->latest()
            ->paginate($recentPerPage, ['*'], 'page', $recentPage);

        $active = $this->appendJoinsLastHour($active);

        return response()->json([
            'active' => $this->appendPlayerLobbyFlags($active, $request->user()),
            'recent' => $recent,
            'recent_hours' => self::LOBBY_RECENT_HOURS,
        ]);
    }

    private function appendPlayerLobbyFlags($games, $user)
    {
        if ($games->isEmpty()) {
            return $games;
        }

        $seatCounts = collect();

        if ($user) {
            $seatCounts = GamePlayer::query()
                ->where('user_id', $user->id)
                ->whereIn('game_id', $games->pluck('id'))
                ->selectRaw('game_id, COUNT(*) as seat_count')
                ->groupBy('game_id')
                ->pluck('seat_count', 'game_id');
        }

        return $games->map(function ($game) use ($seatCounts) {
            $count = (int) ($seatCounts[$game->id] ?? 0);
            $game->setAttribute('joined', $count > 0);
            $game->setAttribute('my_seat_count', $count);
            $game->setAttribute('allow_multi_seat', $this->multiSeat->supports($game));
            HouseColorService::applyCanonicalPaletteToGame($game);

            return $game;
        });
    }

    private function appendJoinsLastHour($games)
    {
        if ($games->isEmpty()) {
            return $games;
        }

        $counts = GamePlayer::query()
            ->select('game_id', DB::raw('COUNT(*) as aggregate'))
            ->whereIn('game_id', $games->pluck('id'))
            ->where('created_at', '>=', now()->subHour())
            ->groupBy('game_id')
            ->pluck('aggregate', 'game_id');

        return $games->map(function ($game) use ($counts) {
            $game->setAttribute('joins_last_hour', (int) ($counts[$game->id] ?? 0));

            return $game;
        });
    }

    public function openForPlayer(Request $request)
    {
        $user = $request->user();

        $games = Game::query()
            ->select($this->lobbyCardColumns())
            ->whereNotIn('status', ['completed', 'cancelled'])
            ->whereHas('players', fn ($q) => $q->where('user_id', $user->id))
            ->with([
                'players' => fn ($q) => $q
                    ->where('user_id', $user->id)
                    ->select('id', 'game_id', 'user_id', 'result', 'house_choices'),
            ])
            ->orderByDesc('updated_at')
            ->limit(40)
            ->get();

        return response()->json(['games' => $games]);
    }

    public function history(Request $request)
    {
        $user = $request->user();
        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);
        $status = $request->query('status');
        $winsOnly = filter_var($request->query('wins_only'), FILTER_VALIDATE_BOOLEAN);

        $query = Game::query()
            ->select($this->lobbyCardColumns())
            ->whereIn('status', ['completed', 'cancelled'])
            ->whereHas('players', fn ($q) => $q->where('user_id', $user->id))
            ->with([
                'players' => fn ($q) => $q
                    ->where('user_id', $user->id)
                    ->select(
                        'id',
                        'game_id',
                        'user_id',
                        'result',
                        'payout_amount',
                        'house_choices',
                    ),
            ])
            ->latest('ended_at');

        if (in_array($status, ['completed', 'cancelled'], true)) {
            $query->where('status', $status);
        }

        if ($winsOnly) {
            $query->whereHas(
                'players',
                fn ($q) => $q
                    ->where('user_id', $user->id)
                    ->whereIn('result', ['winner', 'runner_up'])
            );
        }

        if ($request->filled('from')) {
            $query->where('ended_at', '>=', $request->query('from'));
        }

        if ($request->filled('to')) {
            $query->where('ended_at', '<=', $request->query('to'));
        }

        return $query->paginate($perPage);
    }

    private function lobbyRecentSince()
    {
        return now()->subHours(self::LOBBY_RECENT_HOURS);
    }

    private function activeGameRelations(): array
    {
        return [
            'plan:id,max_players,stages,houses,winner_count,runner_up_count,winner_percentage,runner_percentage,platform_percentage',
            'houseSlots' => fn ($q) => $q
                ->where('stage', 1)
                ->select(
                    'id',
                    'game_id',
                    'stage',
                    'house_number',
                    'house_name',
                    'color',
                    'current_players',
                    'max_players',
                    'status'
                )
                ->orderBy('house_number'),
        ];
    }

    /**
     * @return list<string>
     */
    private function lobbyCardColumns(): array
    {
        return [
            'id',
            'title',
            'entry_fee',
            'max_players',
            'players_joined',
            'stages',
            'houses',
            'status',
            'countdown_seconds',
            'countdown_started_at',
            'join_deadline_at',
            'lobby_filled_at',
            'scheduled_draw_at',
            'pre_start_seconds',
            'starts_at',
            'cancellation_reason',
            'ended_at',
            'game_plan_id',
            'winner_count',
            'runner_up_count',
            'winner_percentage',
            'runner_percentage',
            'platform_percentage',
            'is_duel',
        ];
    }

    public function show(Request $request, Game $game)
    {
        $isPoll = $request->header('X-SpinLuck-Poll') === '1';
        $isNudge = $request->header('X-SpinLuck-Nudge') === '1';

        if ($isNudge) {
            // Run engine inline — required when queue workers are not running locally.
            $game = $this->nudgeGameProgress($game, runInline: true);
        } elseif (! $isPoll) {
            $game = $this->nudgeGameProgress($game, runInline: false);
        } else {
            if ($game->status === 'starting' && $this->lobby->isReadyToRunEngine($game)) {
                RunGameEngineJob::dispatch($game->id);
            }

            if ($game->status === 'running') {
                $this->dispatchStalledStageIfNeeded($game);
            }
        }

        $game->load([
            'houseSlots' => fn ($q) => $q->orderBy('stage')->orderBy('house_number'),
            'rounds' => fn ($q) => $q->with('house')->orderBy('stage'),
            'plan.stageConfigs',
        ]);

        $userPlayer = null;
        $userPlayers = collect();
        $multiSeatMeta = $this->multiSeat->metaFor($game, null);

        if ($user = auth('sanctum')->user()) {
            $userPlayers = GamePlayer::where('game_id', $game->id)
                ->where('user_id', $user->id)
                ->orderBy('id')
                ->get();
            $userPlayer = $userPlayers->first();
            $multiSeatMeta = $this->multiSeat->metaFor($game, $user);
        }

        $game->setAttribute('allow_multi_seat', $multiSeatMeta['enabled']);
        $game->setAttribute('my_seat_count', $multiSeatMeta['count']);

        $occupiedHouseIdsByStage = [];

        if (in_array($game->status, ['running', 'starting', 'lobby_open', 'countdown'], true)) {
            $occupiedHouseIdsByStage = GameJourney::query()
                ->join('game_entries', 'game_entries.id', '=', 'game_journeys.game_entry_id')
                ->where('game_entries.game_id', $game->id)
                ->select('game_journeys.stage', 'game_journeys.game_house_id')
                ->get()
                ->groupBy('stage')
                ->map(fn ($journeys) => $journeys->pluck('game_house_id')->unique()->values()->all())
                ->all();

            $game->setAttribute('occupied_house_ids_by_stage', $occupiedHouseIdsByStage);

            foreach ($game->rounds as $round) {
                if (! empty($round->spin_pool_house_ids)) {
                    continue;
                }

                $stagePool = $occupiedHouseIdsByStage[$round->stage]
                    ?? $occupiedHouseIdsByStage[(string) $round->stage]
                    ?? [];

                if (! empty($stagePool)) {
                    $round->setAttribute('spin_pool_house_ids', $stagePool);
                }
            }
        } else {
            $game->setAttribute('occupied_house_ids_by_stage', $occupiedHouseIdsByStage);
        }

        if ($game->is_duel) {
            $game->setAttribute(
                'duel_colors',
                $game->houseSlots
                    ->where('stage', 1)
                    ->sortBy('house_number')
                    ->values()
                    ->map(fn ($slot) => [
                        'house_number' => (int) $slot->house_number,
                        'name' => $slot->house_name,
                        'color' => $slot->color,
                    ])
                    ->all()
            );
        } else {
            HouseColorService::applyCanonicalPaletteToGame($game);
        }

        return response()->json([
            'game' => $game,
            'my_player' => $userPlayer,
            'my_players' => $userPlayers,
            'multi_seat' => $multiSeatMeta,
        ]);
    }

    public function store(Request $request)
    {
        $allowedStakes = config('game.allowed_entry_fees', [100, 200, 500, 1000]);

        if ($allowedStakes === []) {
            $allowedStakes = [100, 200, 500, 1000];
        }

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'game_plan_id' => 'required|exists:game_plans,id',
            'entry_fee' => ['nullable', 'numeric', Rule::in($allowedStakes)],
            'scheduled_draw_at' => 'nullable|date|after:now',
        ]);

        $plan = GamePlan::with('stageConfigs')->findOrFail($validated['game_plan_id']);

        if ($plan->is_duel) {
            return response()->json([
                'message' => '2-Players games use the dedicated 2-Players Game page, not lobby creation.',
            ], 422);
        }

        if ($this->lobby->requiresScheduledDraw($plan) && empty($validated['scheduled_draw_at'])) {
            return response()->json([
                'message' => 'A scheduled draw date is required for this game size.',
            ], 422);
        }

        $scheduledDrawAt = ! empty($validated['scheduled_draw_at'])
            ? \Carbon\Carbon::parse($validated['scheduled_draw_at'])
            : null;

        if ($scheduledDrawAt) {
            $scheduleError = $this->lobby->validateScheduledDraw($plan, $scheduledDrawAt);

            if ($scheduleError) {
                return response()->json(['message' => $scheduleError], 422);
            }
        }

        $joinDeadline = $this->lobby->resolveJoinDeadline($plan, $scheduledDrawAt);
        $preStartSeconds = (int) config('game.pre_start_seconds', 45);
        $defaultEntryFee = (float) config('game.default_entry_fee', 200);
        $entryFee = isset($validated['entry_fee'])
            ? (float) $validated['entry_fee']
            : $defaultEntryFee;

        if (! in_array($entryFee, array_map('floatval', $allowedStakes), true)) {
            return response()->json([
                'message' => 'Invalid entry stake. Allowed: '.implode(', ', $allowedStakes).'.',
            ], 422);
        }

        $game = DB::transaction(function () use ($validated, $plan, $joinDeadline, $scheduledDrawAt, $preStartSeconds, $entryFee) {
            $game = Game::create([
                'title' => $validated['title'],
                'game_plan_id' => $plan->id,
                'entry_fee' => $entryFee,
                'max_players' => $plan->max_players,
                'players_joined' => 0,
                'stages' => $plan->stageCount(),
                'current_stage' => 1,
                'houses' => $plan->houseCount(),
                'winner_count' => $plan->winner_count,
                'runner_up_count' => $plan->runner_up_count,
                'winner_percentage' => $plan->winner_percentage,
                'runner_percentage' => $plan->runner_percentage,
                'platform_percentage' => $plan->platform_percentage,
                'countdown_seconds' => 0,
                'countdown_started_at' => now(),
                'join_deadline_at' => $joinDeadline,
                'scheduled_draw_at' => $scheduledDrawAt,
                'pre_start_seconds' => $preStartSeconds,
                'status' => 'lobby_open',
            ]);

            $colors = HouseColorService::colors();
            $houseRows = [];
            $timestamp = now();

            foreach ($plan->stageConfigs as $planStage) {
                for ($i = 0; $i < $planStage->houses; $i++) {
                    $houseRows[] = [
                        'game_id' => $game->id,
                        'stage' => $planStage->stage,
                        'house_number' => $i + 1,
                        'house_name' => $colors[$i]['name'],
                        'color' => $colors[$i]['color'],
                        'max_players' => $planStage->players_per_house,
                        'current_players' => 0,
                        'status' => 'open',
                        'created_at' => $timestamp,
                        'updated_at' => $timestamp,
                    ];
                }
            }

            if (! empty($houseRows)) {
                GameHouse::insert($houseRows);
            }

            return $game;
        });

        $created = $game->load('houseSlots');
        HouseColorService::applyCanonicalPaletteToGame($created);

        return response()->json([
            'message' => 'Game created! Lobby is open until all houses are full or the join deadline.',
            'game' => $created,
        ], 201);
    }

    public function join(Request $request)
    {
        $validated = $request->validate([
            'game_id' => 'required|exists:games,id',
            'house_choices' => 'required|array|min:1',
            'house_choices.*' => 'required|integer|min:1|max:10',
        ]);

        $user = $request->user();
        $game = Game::findOrFail($validated['game_id']);

        try {
            $result = $this->gameJoin->join($user, $game, $validated['house_choices']);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if ($result['game'] ?? null) {
            HouseColorService::applyCanonicalPaletteToGame($result['game']);
        }

        return response()->json([
            'message' => $result['message'],
            'game' => $result['game'],
            'my_players' => $result['my_players'] ?? [],
            'multi_seat' => $result['multi_seat'] ?? null,
        ], 201);
    }

    public function cancel(Request $request, Game $game)
    {
        $validated = $request->validate([
            'reason' => 'nullable|string|max:255',
        ]);

        if (in_array($game->status, ['completed', 'cancelled'], true)) {
            return response()->json([
                'message' => 'This game is already ' . $game->status . ' and cannot be cancelled.',
            ], 422);
        }

        if ($game->status === 'running') {
            return response()->json([
                'message' => 'This game is already running and can no longer be cancelled.',
            ], 422);
        }

        $reason = trim($validated['reason'] ?? '') !== ''
            ? trim($validated['reason'])
            : 'Cancelled by admin.';

        $this->cancellation->cancel($game, $reason);

        $cancelled = $game->fresh()->load('houseSlots');
        HouseColorService::applyCanonicalPaletteToGame($cancelled);

        return response()->json([
            'message' => 'Game cancelled. All joined players have been refunded.',
            'game' => $cancelled,
        ]);
    }

    public function destroy(Game $game)
    {
        // Only terminal games (or empty ones) can be deleted so we never wipe a
        // game that still holds players' unsettled stakes. Active games must be
        // cancelled first (which refunds everyone).
        $isTerminal = in_array($game->status, ['completed', 'cancelled'], true);
        $hasPlayers = (int) $game->players()->count() > 0;

        if (! $isTerminal && $hasPlayers) {
            return response()->json([
                'message' => 'This game still has joined players. Cancel it first to refund players, then delete.',
            ], 422);
        }

        DB::transaction(function () use ($game) {
            $game->rounds()->delete();
            $game->houseSlots()->delete();
            $game->players()->delete();
            $game->entries()->delete();
            $game->delete();
        });

        return response()->json([
            'message' => 'Game deleted.',
        ]);
    }

    /**
     * Advance a live game: start the engine or recover a missing stage round.
     */
    private function nudgeGameProgress(Game $game, bool $runInline): Game
    {
        if (in_array($game->status, ['lobby_open', 'countdown', 'starting'], true)) {
            $game = $this->lobbyFinalization->processGame($game, syncStart: $runInline) ?? $game;
            $game->refresh();
        }

        if ($game->status === 'running') {
            if ($runInline) {
                $this->lobbyFinalization->resumeStalledStage($game);
            } else {
                $this->dispatchStalledStageIfNeeded($game);
            }

            $game->refresh();
        }

        return $game;
    }

    /**
     * Non-blocking nudge: queue engine jobs for games past pre-start time.
     * Heavy work (cancel unfilled, refunds) stays on the scheduler.
     */
    private function dispatchDueGameEngines(): void
    {
        $dueIds = Game::query()
            ->where('status', 'starting')
            ->whereNotNull('starts_at')
            ->where('starts_at', '<=', now())
            ->orderBy('id')
            ->limit(5)
            ->pluck('id');

        foreach ($dueIds as $gameId) {
            RunGameEngineJob::dispatch($gameId);
        }
    }

    private function dispatchStalledStageIfNeeded(Game $game): void
    {
        if ($game->status !== 'running') {
            return;
        }

        $stage = (int) $game->current_stage;

        if ($game->rounds()->where('stage', $stage)->exists()) {
            return;
        }

        RunGameStageJob::dispatch($game->id, $stage);
    }
}
