<?php

namespace App\Jobs;

use App\Models\Game;
use App\Services\LobbyFinalizationService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class RunGameEngineJob implements ShouldQueue, ShouldBeUnique
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $uniqueFor = 300;

    public function __construct(public int $gameId) {}

    public function uniqueId(): string
    {
        return 'run-game-engine:'.$this->gameId;
    }

    public function handle(LobbyFinalizationService $finalization): void
    {
        $game = Game::find($this->gameId);

        if (! $game) {
            return;
        }

        $finalization->processGame($game, syncStart: true);
    }
}
