<?php

namespace App\Services\GameEngine;

use App\Jobs\RunGameStageJob;
use App\Models\Game;
use App\Support\CommunityCache;
use App\Services\GameLobbyService;
use App\Services\GameNotificationService;
use Illuminate\Support\Facades\DB;

class GameEngineService
{
    public function __construct(
        protected StageService $stageService,
        protected EliminationService $eliminationService,
        protected NextStageService $nextStageService,
        protected PrizeService $prizeService,
        protected GameLobbyService $lobby,
        protected GameNotificationService $notifications
    ) {}

    public function startGame(Game $game): void
    {
        $shouldDispatchStage = false;

        DB::transaction(function () use ($game, &$shouldDispatchStage) {
            $game->refresh();

            if ($game->status !== 'starting') {
                return;
            }

            if (! $this->lobby->canStartGame($game)) {
                throw new \RuntimeException(
                    "Cannot start game #{$game->id}: lobby is not full."
                );
            }

            $game->update([
                'status' => 'running',
                'starts_at' => $game->starts_at ?? now(),
                'current_stage' => 1,
            ]);

            $shouldDispatchStage = true;
        });

        if ($shouldDispatchStage) {
            // Fired exactly once, on the starting -> running transition.
            $this->notifications->gameStarting($game->fresh());

            // Spin stage 1 immediately (in-process) so the opening spin never
            // waits on an extra queued job. Subsequent stages are still queued
            // with their intended delay from within runStage().
            $this->runStage($game->fresh(), 1);
        }
    }

    public function runStage(Game $game, int $stage): void
    {
        $game->refresh();

        if ($game->status !== 'running') {
            return;
        }

        $round = $this->stageService->spin($game, $stage);
        $this->eliminationService->eliminate($game, $round, $stage);

        $game->refresh();

        if ($stage >= (int) $game->stages) {
            $this->completeGame($game);

            return;
        }

        $remaining = $game->players()->where('result', 'playing')->count();

        if ($remaining === 0) {
            $this->completeGame($game);

            return;
        }

        $this->nextStageService->prepare($game->fresh(), $stage + 1);

        $delay = (int) config('game.stage_delay_seconds', 8);

        RunGameStageJob::dispatch($game->id, $stage + 1)
            ->delay(now()->addSeconds($delay));
    }

    public function completeGame(Game $game): void
    {
        if ($game->status === 'completed') {
            return;
        }

        $game->update([
            'status' => 'completed',
            'ended_at' => now(),
        ]);

        $this->prizeService->distribute($game);

        $game->refresh()->load('players.user');

        foreach ($game->players as $player) {
            if (! $player->user) {
                continue;
            }

            if (in_array($player->result, ['winner', 'runner_up', 'eliminated'], true)) {
                $this->notifications->gameResults($game, $player->user, $player->result, $player);
            }
        }

        CommunityCache::bustPublicStats();
    }
}
