<?php

namespace App\Services\GameEngine;

use App\Models\Game;

class MillionPlayerPayouts
{
    public static function appliesTo(Game $game): bool
    {
        return (int) $game->max_players === 1_000_000;
    }

    /**
     * @return array{winner_share: float, runner_share: float}|null
     */
    public static function perPlayerShares(Game $game): ?array
    {
        if (! self::appliesTo($game)) {
            return null;
        }

        $config = config('game.million_player_payouts', []);
        $reference = (float) ($config['reference_entry_fee'] ?? 100);

        if ($reference <= 0) {
            return null;
        }

        $scale = (float) $game->entry_fee / $reference;

        return [
            'winner_share' => round(((float) ($config['winner_share'] ?? 300_000)) * $scale, 2),
            'runner_share' => round(((float) ($config['runner_share'] ?? 22_000)) * $scale, 2),
        ];
    }
}
