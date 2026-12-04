<?php

namespace App\Jobs;

use App\Models\Game;
use App\Services\GameEngine\GameEngineService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class RunGameStageJob implements ShouldQueue, ShouldBeUnique
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $uniqueFor = 600;

    public int $tries = 3;

    public int $timeout = 120;

    public function __construct(
        public int $gameId,
        public int $stage
    ) {}

    public function uniqueId(): string
    {
        return "run-game-stage:{$this->gameId}:{$this->stage}";
    }

    public function handle(GameEngineService $engine): void
    {
        $game = Game::find($this->gameId);

        if (! $game || $game->status !== 'running') {
            return;
        }

        $engine->runStage($game, $this->stage);
    }
}
