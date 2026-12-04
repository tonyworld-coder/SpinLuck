<?php

namespace App\Services\GameEngine;

use App\Models\Game;

class DuelMode
{
    public static function isDuel(Game $game): bool
    {
        return (bool) ($game->is_duel ?? false);
    }
}
