<?php

namespace Tests\Unit;

use Database\Seeders\GamePlanSeeder;
use Tests\TestCase;

class GamePlanSeederTest extends TestCase
{
    public function test_quick_ladder_uses_ninety_percent_winner_pool(): void
    {
        foreach ([10, 20, 50, 100] as $maxPlayers) {
            $split = GamePlanSeeder::standardPlayerSplit($maxPlayers);

            $this->assertSame(90.0, $split['winner'], "max_players {$maxPlayers}");
            $this->assertSame(10.0, $split['platform']);
        }
    }

    public function test_room_ladder_uses_ninety_percent_winner_pool(): void
    {
        foreach ([250, 500, 1000] as $maxPlayers) {
            $split = GamePlanSeeder::standardPlayerSplit($maxPlayers);

            $this->assertSame(90.0, $split['winner'], "max_players {$maxPlayers}");
            $this->assertSame(10.0, $split['platform']);
        }
    }

    public function test_growth_standard_plans_use_ninety_percent_winner_pool(): void
    {
        foreach ([2500, 5000] as $maxPlayers) {
            $split = GamePlanSeeder::standardPlayerSplit($maxPlayers);

            $this->assertSame(90.0, $split['winner'], "max_players {$maxPlayers}");
            $this->assertSame(10.0, $split['platform']);
        }
    }

    public function test_sampled_winner_ladder_uses_ten_winners(): void
    {
        foreach ([250, 500, 1000, 2500, 5000] as $maxPlayers) {
            $this->assertSame(
                GamePlanSeeder::SAMPLED_WINNER_COUNT,
                GamePlanSeeder::planWinnerCount($maxPlayers),
                "max_players {$maxPlayers}"
            );
        }

        foreach ([10, 20, 50, 100] as $maxPlayers) {
            $this->assertSame(
                (int) ($maxPlayers / 10),
                GamePlanSeeder::planWinnerCount($maxPlayers),
                "max_players {$maxPlayers}"
            );
        }
    }
}
