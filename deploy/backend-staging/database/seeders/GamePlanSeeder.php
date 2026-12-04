<?php

namespace Database\Seeders;

use App\Models\GamePlan;
use App\Models\GamePlanStage;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class GamePlanSeeder extends Seeder
{
    /**
     * Bigger lobbies (250–5000): random sample from winning color — jackpot scales with lobby size.
     * Quick (≤100): everyone on the winning color still shares the pool.
     */
    public const SAMPLED_WINNER_COUNT = 10;

    public const SAMPLED_WINNER_MIN_MAX_PLAYERS = 250;

    public const SAMPLED_WINNER_MAX_MAX_PLAYERS = 5000;

    /**
     * Ladder tiers (max_players). Quick uses 20 instead of 25 — 10 houses need even capacity.
     */
    private const LADDER = [
        'quick' => [10, 20, 50, 100],
        'room' => [250, 500, 1000],
        'growth' => [2500, 5000, 10000],
        'large' => [25000, 50000, 100000],
        'mega' => [250000, 500000, 1000000],
    ];

    public function run(): void
    {
        $plans = [];

        foreach (self::LADDER as $sizes) {
            foreach ($sizes as $maxPlayers) {
                $plans[] = $this->buildPlanDefinition($maxPlayers);
            }
        }

        DB::transaction(function () use ($plans) {
            foreach ($plans as $planData) {
                $playersPerHouse = $planData['players_per_house'];
                unset($planData['players_per_house']);

                $plan = GamePlan::updateOrCreate(
                    ['max_players' => $planData['max_players']],
                    $planData
                );

                GamePlanStage::where('game_plan_id', $plan->id)->delete();

                $survivors = $plan->max_players;

                for ($stage = 1; $stage <= $plan->stages; $stage++) {
                    $survivorsAfter = (int) ($survivors / $plan->houses);

                    GamePlanStage::create([
                        'game_plan_id' => $plan->id,
                        'stage' => $stage,
                        'houses' => $plan->houses,
                        'survivors' => $survivorsAfter,
                        'players_per_house' => (int) ($survivors / $plan->houses),
                    ]);

                    $survivors = $survivorsAfter;
                }
            }
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function buildPlanDefinition(int $maxPlayers): array
    {
        $houses = 10;
        $stages = 1;
        $playersPerHouse = (int) ($maxPlayers / $houses);

        if ($maxPlayers >= 10_000) {
            $split = self::megaPlayerSplit($maxPlayers);

            return [
                'max_players' => $maxPlayers,
                'stages' => $stages,
                'houses' => $houses,
                'players_per_house' => $playersPerHouse,
                'winner_count' => 100,
                'runner_up_count' => 900,
                'winner_percentage' => $split['winner'],
                'runner_percentage' => $split['runner'],
                'platform_percentage' => $split['platform'],
                'countdown_seconds' => self::countdownForMega($maxPlayers),
            ];
        }

        $split = self::standardPlayerSplit($maxPlayers);

        return [
            'max_players' => $maxPlayers,
            'stages' => $stages,
            'houses' => $houses,
            'players_per_house' => $playersPerHouse,
            'winner_count' => self::planWinnerCount($maxPlayers),
            'runner_up_count' => 0,
            'winner_percentage' => $split['winner'],
            'runner_percentage' => $split['runner'],
            'platform_percentage' => $split['platform'],
            'countdown_seconds' => self::countdownForSmall($maxPlayers),
        ];
    }

    /**
     * Non-mega plans (below 10k): 90% to players / 10% platform. Mega band uses {@see megaPlayerSplit}.
     *
     * @return array{winner: float, runner: float, platform: float}
     */
    public static function planWinnerCount(int $maxPlayers): int
    {
        if ($maxPlayers >= self::SAMPLED_WINNER_MIN_MAX_PLAYERS
            && $maxPlayers <= self::SAMPLED_WINNER_MAX_MAX_PLAYERS) {
            return self::SAMPLED_WINNER_COUNT;
        }

        return (int) ($maxPlayers / 10);
    }

    public static function standardPlayerSplit(int $maxPlayers): array
    {
        return [
            'winner' => 90.0,
            'runner' => 0.0,
            'platform' => 10.0,
        ];
    }

    /**
     * Platform % ramps 22 → 30 → 52.5; player pool split ~77% winners / ~23% runners inside mega band.
     *
     * @return array{winner: float, runner: float, platform: float}
     */
    public static function megaPlayerSplit(int $maxPlayers): array
    {
        $log = log10(max($maxPlayers, 10_000));

        if ($maxPlayers >= 1_000_000) {
            return [
                'winner' => 25.0,
                'runner' => 22.5,
                'platform' => 52.5,
            ];
        }

        if ($maxPlayers >= 100_000) {
            $t = ($log - 5) / 1;

            return [
                'platform' => round(30 + $t * 22.5, 1),
                'winner' => round(55 + $t * (25 - 55), 1),
                'runner' => round(15 + $t * (22.5 - 15), 1),
            ];
        }

        $t = ($log - 4) / 1;

        return [
            'platform' => round(22 + $t * 8, 1),
            'winner' => round(60 + $t * (55 - 60), 1),
            'runner' => round(18 + $t * (15 - 18), 1),
        ];
    }

    private static function countdownForSmall(int $maxPlayers): int
    {
        if ($maxPlayers <= 100) {
            return 10;
        }

        if ($maxPlayers <= 1000) {
            return 12;
        }

        return 15;
    }

    private static function countdownForMega(int $maxPlayers): int
    {
        if ($maxPlayers <= 10_000) {
            return 15;
        }

        if ($maxPlayers <= 100_000) {
            return 20;
        }

        return 30;
    }
}
