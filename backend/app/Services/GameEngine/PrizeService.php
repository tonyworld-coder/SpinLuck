<?php

namespace App\Services\GameEngine;

use App\Models\Game;
use App\Services\HouseColorService;
use Illuminate\Support\Facades\DB;

class PrizeService
{
    public function distribute(Game $game): array
    {
        $pool = $game->totalPool();

        $platformAmount = round($pool * ((float) $game->platform_percentage / 100), 2);
        $winnerPool = round($pool * ((float) $game->winner_percentage / 100), 2);
        $runnerPool = round($pool * ((float) ($game->runner_percentage ?? 0) / 100), 2);

        $winners = $game->players()->where('result', 'winner')->get();
        $runners = $game->players()->where('result', 'runner_up')->get();

        $millionShares = MillionPlayerPayouts::perPlayerShares($game);

        if ($millionShares !== null) {
            $winnerShare = $millionShares['winner_share'];
            $runnerShare = $runners->isNotEmpty() ? $millionShares['runner_share'] : 0;
        } else {
            $winnerCount = max($winners->count(), 1);
            $runnerCount = max($runners->count(), 1);

            $winnerShare = floor(($winnerPool / $winnerCount) * 100) / 100;
            $runnerShare = $runners->isNotEmpty()
                ? floor(($runnerPool / $runnerCount) * 100) / 100
                : 0;
        }

        $summary = [
            'pool' => $pool,
            'platform_amount' => $platformAmount,
            'winner_pool' => $winnerPool,
            'runner_pool' => $runnerPool,
            'winner_share' => $winnerShare,
            'runner_share' => $runnerShare,
            'winners_paid' => 0,
            'runners_paid' => 0,
        ];

        DB::transaction(function () use ($game, $winners, $runners, $winnerShare, $runnerShare, &$summary) {
            foreach ($winners as $player) {
                if ($winnerShare <= 0) {
                    continue;
                }

                $pathLabel = HouseColorService::formatChoicesPath($player->house_choices ?? []);

                \App\Services\WalletService::credit(
                    $player->user_id,
                    $winnerShare,
                    'winning',
                    'Winner payout: "' . $game->title . '"' . ($pathLabel !== '' ? ' — ' . $pathLabel : '')
                );

                $player->update(['payout_amount' => $winnerShare]);

                $summary['winners_paid']++;
            }

            foreach ($runners as $player) {
                if ($runnerShare <= 0) {
                    continue;
                }

                $pathLabel = HouseColorService::formatChoicesPath($player->house_choices ?? []);

                \App\Services\WalletService::credit(
                    $player->user_id,
                    $runnerShare,
                    'runner_up',
                    'Runner-up payout: "' . $game->title . '"' . ($pathLabel !== '' ? ' — ' . $pathLabel : '')
                );

                $player->update(['payout_amount' => $runnerShare]);

                $summary['runners_paid']++;
            }
        });

        return $summary;
    }
}
