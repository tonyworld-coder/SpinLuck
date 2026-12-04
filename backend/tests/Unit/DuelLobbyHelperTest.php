<?php

namespace Tests\Unit;

use App\Models\Game;
use App\Models\GameHouse;
use App\Services\DuelLobbyHelper;
use Illuminate\Support\Collection;
use Tests\TestCase;

class DuelLobbyHelperTest extends TestCase
{
    public function test_joinable_when_one_color_taken_on_single_lobby(): void
    {
        $game = new Game(['id' => 1]);
        $game->setRelation('houseSlots', Collection::make([
            new GameHouse(['stage' => 1, 'house_number' => 1, 'status' => 'closed', 'current_players' => 1, 'max_players' => 1]),
            new GameHouse(['stage' => 1, 'house_number' => 2, 'status' => 'open', 'current_players' => 0, 'max_players' => 1]),
        ]));

        $joinable = DuelLobbyHelper::joinableHouseNumbers(Collection::make([$game]));

        $this->assertSame([2], $joinable);
        $this->assertSame([1], DuelLobbyHelper::occupiedHouseNumbersForMatchmaking(Collection::make([$game])));
    }

    public function test_both_colors_joinable_when_two_lobbies_took_opposite_colors(): void
    {
        $gameA = new Game(['id' => 1]);
        $gameA->setRelation('houseSlots', Collection::make([
            new GameHouse(['stage' => 1, 'house_number' => 1, 'status' => 'closed', 'current_players' => 1, 'max_players' => 1]),
            new GameHouse(['stage' => 1, 'house_number' => 2, 'status' => 'open', 'current_players' => 0, 'max_players' => 1]),
        ]));

        $gameB = new Game(['id' => 2]);
        $gameB->setRelation('houseSlots', Collection::make([
            new GameHouse(['stage' => 1, 'house_number' => 1, 'status' => 'open', 'current_players' => 0, 'max_players' => 1]),
            new GameHouse(['stage' => 1, 'house_number' => 2, 'status' => 'closed', 'current_players' => 1, 'max_players' => 1]),
        ]));

        $joinable = DuelLobbyHelper::joinableHouseNumbers(Collection::make([$gameA, $gameB]));

        $this->assertSame([1, 2], $joinable);
        $this->assertSame([], DuelLobbyHelper::occupiedHouseNumbersForMatchmaking(Collection::make([$gameA, $gameB])));
    }
}
