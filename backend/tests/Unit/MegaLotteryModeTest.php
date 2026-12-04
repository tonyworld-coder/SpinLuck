<?php

namespace Tests\Unit;

use App\Models\Game;
use App\Services\GameEngine\MegaLotteryMode;
use Tests\TestCase;

class MegaLotteryModeTest extends TestCase
{
    public function test_room_tier_uses_lottery_when_winner_count_below_house_capacity(): void
    {
        foreach ([1000, 5000] as $maxPlayers) {
            $game = new Game([
                'max_players' => $maxPlayers,
                'stages' => 1,
                'winner_count' => 10,
                'runner_up_count' => 0,
            ]);

            $this->assertTrue(MegaLotteryMode::usesRoomLotteryElimination($game), "max {$maxPlayers}");
            $this->assertTrue(MegaLotteryMode::usesLotteryElimination($game));
        }
    }

    public function test_quick_tier_does_not_use_room_lottery(): void
    {
        $game = new Game([
            'max_players' => 20,
            'stages' => 1,
            'winner_count' => 2,
            'runner_up_count' => 0,
        ]);

        $this->assertFalse(MegaLotteryMode::usesRoomLotteryElimination($game));
        $this->assertFalse(MegaLotteryMode::usesLotteryElimination($game));
    }

    public function test_mega_tier_uses_lottery_with_runners(): void
    {
        $game = new Game([
            'max_players' => 10_000,
            'stages' => 1,
            'winner_count' => 100,
            'runner_up_count' => 900,
        ]);

        $this->assertTrue(MegaLotteryMode::usesMegaLotteryElimination($game));
        $this->assertTrue(MegaLotteryMode::usesLotteryElimination($game));
    }
}
