<?php

namespace App\Services;

use App\Jobs\RunGameEngineJob;
use App\Models\Game;
use App\Services\GameEngine\GameEngineService;
use Illuminate\Support\Facades\DB;

class LobbyFinalizationService
{
    public function __construct(
        protected GameCancellationService $cancellation,
        protected GameEngineService $engine,
        protected GameLobbyService $lobby,
        protected GameNotificationService $notifications
    ) {}

    /**
     * Mark a full lobby as starting and schedule the engine.
     */
    public function markLobbyFull(Game $game): ?Game
    {
        $dispatch = false;

        $game = DB::transaction(function () use ($game, &$dispatch) {
            $game = Game::where('id', $game->id)->lockForUpdate()->first();

            if (! $game || ! in_array($game->status, GameLobbyService::OPEN_STATUSES, true)) {
                return $game;
            }

            if (! $this->lobby->isLobbyFull($game)) {
                return $game;
            }

            if ($game->status === 'starting') {
                return $game;
            }

            $preStart = $this->lobby->preStartSeconds($game);

            $game->update([
                'status' => 'starting',
                'lobby_filled_at' => now(),
                'starts_at' => now()->addSeconds($preStart),
                'pre_start_seconds' => $preStart,
            ]);

            $dispatch = true;

            return $game->fresh();
        });

        if ($dispatch && $game) {
            $this->notifications->lobbyFull($game);
        }

        return $game;
    }

    /**
     * Process lobby deadlines, pre-start timers, and expired join windows.
     */
    public function processGame(Game $game, bool $syncStart = false): ?Game
    {
        $game->refresh();

        if (in_array($game->status, GameLobbyService::OPEN_STATUSES, true)) {
            if ($this->lobby->isLobbyFull($game)) {
                return $this->finalizeStartingGame($game, $syncStart);
            }

            if ($this->lobby->shouldCancelUnfilled($game)) {
                $this->cancellation->cancel(
                    $game,
                    'Lobby did not fill before the deadline.'
                );

                return $game->fresh();
            }

            return $game;
        }

        if ($game->status === 'starting') {
            return $this->finalizeStartingGame($game, $syncStart);
        }

        return $game;
    }

    protected function finalizeStartingGame(Game $game, bool $syncStart): ?Game
    {
        if ($game->status !== 'starting') {
            $game = $this->markLobbyFull($game) ?? $game;
        }

        if ($game->status !== 'starting' || ! $this->lobby->isReadyToRunEngine($game)) {
            return $game;
        }

        $dispatchGameId = null;

        $game = DB::transaction(function () use ($game, $syncStart, &$dispatchGameId) {
            $game = Game::where('id', $game->id)->lockForUpdate()->first();

            if (! $game || $game->status !== 'starting') {
                return $game;
            }

            if (! $this->lobby->isReadyToRunEngine($game)) {
                return $game;
            }

            if (! $this->lobby->canStartGame($game)) {
                return $game;
            }

            if ($syncStart) {
                $this->engine->startGame($game);
            } else {
                $dispatchGameId = $game->id;
            }

            return $game->fresh();
        });

        if ($dispatchGameId) {
            RunGameEngineJob::dispatch($dispatchGameId);
        }

        return $game;
    }

    /**
     * Recover a running game whose current stage never produced a round.
     * Serialized via a row lock so concurrent pollers can't double-spin.
     */
    public function resumeStalledStage(Game $game): void
    {
        if ($game->status !== 'running') {
            return;
        }

        $stage = (int) $game->current_stage;

        if ($game->rounds()->where('stage', $stage)->exists()) {
            return;
        }

        DB::transaction(function () use ($game, $stage) {
            $locked = Game::where('id', $game->id)->lockForUpdate()->first();

            if (! $locked || $locked->status !== 'running') {
                return;
            }

            if ((int) $locked->current_stage !== $stage) {
                return;
            }

            if ($locked->rounds()->where('stage', $stage)->exists()) {
                return;
            }

            // Round creation happens inside runStage while we hold the row lock,
            // so a concurrent poller will see the round and skip.
            $this->engine->runStage($locked, $stage);
        });
    }

    public function processOpenLobbies(int $limit = 10): void
    {
        $games = Game::query()
            ->whereIn('status', ['lobby_open', 'countdown', 'starting'])
            ->orderBy('id')
            ->limit($limit * 3)
            ->get();

        foreach ($games->take($limit) as $game) {
            $this->processGame($game, syncStart: false);
        }
    }

    /** @deprecated Use processOpenLobbies() */
    public function finalizeExpiredCountdowns(int $limit = 5): void
    {
        $this->processOpenLobbies($limit);
    }

    /** @deprecated */
    public function countdownHasEnded(Game $game): bool
    {
        return $this->lobby->joinDeadlinePassed($game)
            || ($game->status === 'starting' && $this->lobby->isReadyToRunEngine($game));
    }

    /** @deprecated */
    public function finalizeIfDue(Game $game, bool $syncStart = false): ?Game
    {
        return $this->processGame($game, $syncStart);
    }
}
