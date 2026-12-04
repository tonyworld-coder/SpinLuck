<?php

namespace App\Console\Commands;

use App\Services\LobbyFinalizationService;
use Illuminate\Console\Command;

class FinalizeExpiredLobbies extends Command
{
    protected $signature = 'games:finalize-lobbies';

    protected $description = 'Process open lobbies: cancel unfilled games or start full ones';

    public function handle(LobbyFinalizationService $finalization): int
    {
        $finalization->processOpenLobbies();

        $this->info('Processed open lobbies.');

        return self::SUCCESS;
    }
}
