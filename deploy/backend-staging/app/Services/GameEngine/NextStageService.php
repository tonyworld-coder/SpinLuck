<?php

namespace App\Services\GameEngine;

use App\Models\Game;
use App\Models\GameEntry;
use App\Models\GameHouse;
use App\Models\GameJourney;
use App\Models\GamePlayer;

class NextStageService
{
    public function prepare(Game $game, int $nextStage): void
    {
        $players = GamePlayer::where('game_id', $game->id)
            ->where('result', 'playing')
            ->get();

        if ($players->isEmpty()) {
            return;
        }

        GameHouse::where('game_id', $game->id)
            ->where('stage', $nextStage)
            ->update([
                'current_players' => 0,
                'status' => 'open',
            ]);

        foreach ($players as $player) {
            $choices = $player->house_choices ?? [];
            $houseNumber = (int) ($choices[(string) $nextStage] ?? $choices[$nextStage] ?? 0);

            if ($houseNumber < 1) {
                throw new \RuntimeException("Player {$player->user_id} missing house choice for stage {$nextStage}.");
            }

            $house = GameHouse::where('game_id', $game->id)
                ->where('stage', $nextStage)
                ->where('house_number', $houseNumber)
                ->firstOrFail();

            $player->update([
                'current_stage' => $nextStage,
                'current_house_id' => $house->id,
            ]);

            GameEntry::where('game_id', $game->id)
                ->where('user_id', $player->user_id)
                ->update(['current_stage' => $nextStage]);

            GameJourney::create([
                'game_entry_id' => GameEntry::where('game_id', $game->id)
                    ->where('user_id', $player->user_id)
                    ->value('id'),
                'stage' => $nextStage,
                'game_house_id' => $house->id,
            ]);

            $house->increment('current_players');

            if ($house->current_players >= $house->max_players) {
                $house->update(['status' => 'closed']);
            }
        }

        $game->update(['current_stage' => $nextStage]);
    }
}
