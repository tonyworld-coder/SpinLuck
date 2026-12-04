<?php

namespace App\Services;

use App\Models\Game;
use App\Models\GameHouse;
use App\Models\GamePlan;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class DuelGameFactory
{
    public function __construct(
        protected GameLobbyService $lobby,
    ) {}

    public function duelPlan(): GamePlan
    {
        $plan = GamePlan::query()->where('is_duel', true)->with('stageConfigs')->first();

        if (! $plan) {
            throw new RuntimeException('2-Man Spin is not configured yet. Please contact support.');
        }

        return $plan;
    }

    public function createOpenLobby(float $entryFee): Game
    {
        $plan = $this->duelPlan();
        $joinDeadline = now()->addSeconds(
            (int) config('game.duel_join_window_seconds', 600)
        );
        $preStartSeconds = (int) config('game.duel_pre_start_seconds', 20);

        return DB::transaction(function () use ($plan, $entryFee, $joinDeadline, $preStartSeconds) {
            $game = Game::create([
                'title' => config('game.duel_title', '2-Man Spin'),
                'game_plan_id' => $plan->id,
                'is_duel' => true,
                'entry_fee' => $entryFee,
                'max_players' => $plan->max_players,
                'players_joined' => 0,
                'stages' => $plan->stageCount(),
                'current_stage' => 1,
                'houses' => $plan->houseCount(),
                'winner_count' => $plan->winner_count,
                'runner_up_count' => $plan->runner_up_count,
                'winner_percentage' => $plan->winner_percentage,
                'runner_percentage' => $plan->runner_percentage,
                'platform_percentage' => $plan->platform_percentage,
                'countdown_seconds' => 0,
                'countdown_started_at' => now(),
                'join_deadline_at' => $joinDeadline,
                'scheduled_draw_at' => null,
                'pre_start_seconds' => $preStartSeconds,
                'status' => 'lobby_open',
            ]);

            $duelColors = HouseColorService::randomDuelPair();
            $houseRows = [];
            $timestamp = now();

            foreach ($plan->stageConfigs as $planStage) {
                for ($i = 0; $i < $planStage->houses; $i++) {
                    $meta = $duelColors[$i] ?? $duelColors[0];
                    $houseRows[] = [
                        'game_id' => $game->id,
                        'stage' => $planStage->stage,
                        'house_number' => $meta['number'],
                        'house_name' => $meta['name'],
                        'color' => $meta['color'],
                        'max_players' => $planStage->players_per_house,
                        'current_players' => 0,
                        'status' => 'open',
                        'created_at' => $timestamp,
                        'updated_at' => $timestamp,
                    ];
                }
            }

            if ($houseRows !== []) {
                GameHouse::insert($houseRows);
            }

            return $game;
        });
    }
}
