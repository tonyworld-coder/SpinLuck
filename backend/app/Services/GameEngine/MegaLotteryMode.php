<?php

namespace App\Services\GameEngine;

use App\Models\Game;

class MegaLotteryMode
{
    public const MIN_MAX_PLAYERS = 10_000;

    public const ROOM_LOTTERY_MIN_MAX_PLAYERS = 250;

    /** Room + growth (2500–5000) use sampled winners; 10k+ is mega with runner-ups. */
    public const ROOM_LOTTERY_MAX_MAX_PLAYERS = 5000;

    /**
     * One spin: sample winner_count from the winning color (room 250–1k; mega 10k+ with runner-ups).
     */
    public static function usesLotteryElimination(Game $game): bool
    {
        if ((int) $game->stages !== 1) {
            return false;
        }

        return self::usesMegaLotteryElimination($game)
            || self::usesRoomLotteryElimination($game);
    }

    public static function usesMegaLotteryElimination(Game $game): bool
    {
        return (int) $game->max_players >= self::MIN_MAX_PLAYERS
            && (int) ($game->runner_up_count ?? 0) > 0;
    }

    public static function usesRoomLotteryElimination(Game $game): bool
    {
        $max = (int) $game->max_players;
        $winnerCount = (int) ($game->winner_count ?? 0);

        if ($max < self::ROOM_LOTTERY_MIN_MAX_PLAYERS || $max > self::ROOM_LOTTERY_MAX_MAX_PLAYERS) {
            return false;
        }

        if ((int) ($game->runner_up_count ?? 0) > 0) {
            return false;
        }

        return $winnerCount > 0 && $winnerCount < (int) ($max / 10);
    }
}
