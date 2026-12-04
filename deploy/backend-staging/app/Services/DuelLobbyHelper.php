<?php

namespace App\Services;

use App\Models\Game;
use Illuminate\Support\Collection;

class DuelLobbyHelper
{
    public const DUEL_HOUSE_COUNT = 2;

    /**
     * House numbers a joiner can pick to enter at least one waiting lobby.
     *
     * @param  Collection<int, Game>  $waitingGames
     * @return int[]
     */
    public static function joinableHouseNumbers(Collection $waitingGames): array
    {
        if ($waitingGames->isEmpty()) {
            return range(1, self::DUEL_HOUSE_COUNT);
        }

        $joinable = [];

        for ($houseNumber = 1; $houseNumber <= self::DUEL_HOUSE_COUNT; $houseNumber++) {
            foreach ($waitingGames as $game) {
                if (self::isHouseOpenOnGame($game, $houseNumber)) {
                    $joinable[] = $houseNumber;
                    break;
                }
            }
        }

        return $joinable;
    }

    /**
     * Colors that cannot be used to join any waiting lobby at this stake.
     *
     * @param  Collection<int, Game>  $waitingGames
     * @return int[]
     */
    public static function occupiedHouseNumbersForMatchmaking(Collection $waitingGames): array
    {
        $joinable = self::joinableHouseNumbers($waitingGames);
        $all = range(1, self::DUEL_HOUSE_COUNT);

        return array_values(array_diff($all, $joinable));
    }

    public static function isHouseOpenOnGame(Game $game, int $houseNumber): bool
    {
        $slots = $game->relationLoaded('houseSlots')
            ? $game->houseSlots
            : $game->houseSlots()->where('stage', 1)->get();

        $house = $slots->first(fn ($slot) => (int) $slot->house_number === $houseNumber);

        if (! $house) {
            return false;
        }

        return $house->status === 'open'
            && (int) $house->current_players < (int) $house->max_players;
    }
}
