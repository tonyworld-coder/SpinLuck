<?php

namespace Database\Seeders;

use App\Models\GamePlan;
use App\Models\GamePlanStage;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DuelGamePlanSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $plan = GamePlan::updateOrCreate(
                ['is_duel' => true],
                [
                    'max_players' => 2,
                    'stages' => 1,
                    'houses' => 2,
                    'winner_count' => 1,
                    'runner_up_count' => 0,
                    'winner_percentage' => 90,
                    'runner_percentage' => 0,
                    'platform_percentage' => 10,
                    'countdown_seconds' => 0,
                ]
            );

            GamePlanStage::where('game_plan_id', $plan->id)->delete();

            GamePlanStage::create([
                'game_plan_id' => $plan->id,
                'stage' => 1,
                'houses' => 2,
                'survivors' => 1,
                'players_per_house' => 1,
            ]);
        });
    }
}
