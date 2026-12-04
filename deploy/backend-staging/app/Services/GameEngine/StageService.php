<?php

namespace App\Services\GameEngine;

use App\Models\Game;
use App\Models\GameHouse;
use App\Models\GamePlayer;
use App\Models\GameRound;
use Illuminate\Support\Collection;

class StageService
{
    public function spin(Game $game, int $stage): GameRound
    {
        $players = GamePlayer::where('game_id', $game->id)
            ->where('result', 'playing')
            ->where('current_stage', $stage)
            ->get();

        if ($players->isEmpty()) {
            throw new \RuntimeException("No playing users for stage {$stage}.");
        }

        $eligibleHouseIds = $players
            ->pluck('current_house_id')
            ->filter()
            ->unique()
            ->values();

        /** @var Collection<int, GameHouse> $allStageHouses */
        $allStageHouses = GameHouse::query()
            ->where('game_id', $game->id)
            ->where('stage', $stage)
            ->orderBy('house_number')
            ->get();

        $occupiedHouses = $allStageHouses
            ->whereIn('id', $eligibleHouseIds)
            ->values();

        if ($occupiedHouses->isEmpty()) {
            throw new \RuntimeException("No occupied houses for stage {$stage}.");
        }

        // Duels: 50/50 between occupied colors only (not join order / host).
        if (DuelMode::isDuel($game)) {
            if ($occupiedHouses->isEmpty()) {
                throw new \RuntimeException("No occupied houses for duel stage {$stage}.");
            }

            $spinPoolHouses = $occupiedHouses;
            $winningHouse = $occupiedHouses->get(
                random_int(0, $occupiedHouses->count() - 1)
            );
        } elseif (MegaLotteryMode::usesLotteryElimination($game)) {
            if ($allStageHouses->isEmpty()) {
                throw new \RuntimeException("No houses configured for stage {$stage}.");
            }

            $spinPoolHouses = $allStageHouses;
            $winningHouse = $allStageHouses->get(
                random_int(0, $allStageHouses->count() - 1)
            );
        } else {
            $spinPoolHouses = $occupiedHouses;
            $winningHouse = $occupiedHouses->get(
                random_int(0, $occupiedHouses->count() - 1)
            );
        }

        if (! $winningHouse) {
            throw new \RuntimeException("No winning house could be selected for stage {$stage}.");
        }

        $playersBefore = $players->count();
        $playersAfter = $players
            ->where('current_house_id', $winningHouse->id)
            ->count();

        if ($playersAfter < 1 && ! MegaLotteryMode::usesLotteryElimination($game)) {
            throw new \RuntimeException(
                "Winning house {$winningHouse->house_name} has no players on stage {$stage}."
            );
        }

        if (! $eligibleHouseIds->contains($winningHouse->id)) {
            throw new \RuntimeException(
                "Winning house {$winningHouse->id} is outside the eligible spin pool."
            );
        }

        return GameRound::create([
            'game_id' => $game->id,
            'stage' => $stage,
            'game_house_id' => $winningHouse->id,
            'spin_pool_house_ids' => $spinPoolHouses->pluck('id')->values()->all(),
            'players_before' => $playersBefore,
            'players_after' => $playersAfter,
            'spun_at' => now(),
        ]);
    }
}
