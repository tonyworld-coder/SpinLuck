<?php

namespace App\Services\GameEngine;

use App\Models\Game;
use App\Models\GameEntry;
use App\Models\GamePlayer;
use App\Models\GameRound;

class EliminationService
{
    public function eliminate(Game $game, GameRound $round, int $stage): void
    {
        if (MegaLotteryMode::usesLotteryElimination($game)) {
            $this->eliminateMegaLottery($game, $round);

            return;
        }

        $isFinalStage = $stage >= $game->stages;

        $players = GamePlayer::where('game_id', $game->id)
            ->where('result', 'playing')
            ->get();

        foreach ($players as $player) {
            if ((int) $player->current_house_id === (int) $round->game_house_id) {
                if ($isFinalStage) {
                    $player->update(['result' => 'winner']);

                    GameEntry::where('game_id', $game->id)
                        ->where('user_id', $player->user_id)
                        ->update(['status' => 'winner']);
                }

                continue;
            }

            if ($isFinalStage) {
                $hasRunnerUps = (int) ($game->runner_up_count ?? 0) > 0;
                $result = $hasRunnerUps ? 'runner_up' : 'eliminated';

                $player->update(['result' => $result]);

                GameEntry::where('game_id', $game->id)
                    ->where('user_id', $player->user_id)
                    ->update(['status' => $result]);
            } else {
                $player->update(['result' => 'eliminated']);

                GameEntry::where('game_id', $game->id)
                    ->where('user_id', $player->user_id)
                    ->update(['status' => 'eliminated']);
            }
        }
    }

    /**
     * Winning house from the spin; sample winner_count from that house and
     * runner_up_count from all other houses still in play.
     */
    protected function eliminateMegaLottery(Game $game, GameRound $round): void
    {
        $winnerTarget = max(0, (int) $game->winner_count);
        $runnerTarget = max(0, (int) $game->runner_up_count);
        $winningHouseId = (int) $round->game_house_id;

        $players = GamePlayer::where('game_id', $game->id)
            ->where('result', 'playing')
            ->get();

        $inWin = $players->filter(
            fn (GamePlayer $p) => (int) $p->current_house_id === $winningHouseId
        )->values();

        $outWin = $players->filter(
            fn (GamePlayer $p) => (int) $p->current_house_id !== $winningHouseId
        )->values();

        $winnerIds = $inWin->shuffle()->take(min($winnerTarget, $inWin->count()))->pluck('id');
        $runnerIds = $outWin->shuffle()->take(min($runnerTarget, $outWin->count()))->pluck('id');

        foreach ($players as $player) {
            if ($winnerIds->contains($player->id)) {
                $player->update(['result' => 'winner']);
                GameEntry::where('game_id', $game->id)
                    ->where('user_id', $player->user_id)
                    ->update(['status' => 'winner']);

                continue;
            }

            if ($runnerIds->contains($player->id)) {
                $player->update(['result' => 'runner_up']);
                GameEntry::where('game_id', $game->id)
                    ->where('user_id', $player->user_id)
                    ->update(['status' => 'runner_up']);

                continue;
            }

            $player->update(['result' => 'eliminated']);
            GameEntry::where('game_id', $game->id)
                ->where('user_id', $player->user_id)
                ->update(['status' => 'eliminated']);
        }
    }
}
