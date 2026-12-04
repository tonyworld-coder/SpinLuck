<?php

namespace App\Jobs;

use App\Models\Game;
use App\Models\User;
use App\Notifications\DuelBattleInviteNotification;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Notification;

class BroadcastDuelBattleInviteJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public int $gameId,
        public int $hostUserId,
    ) {}

    public function handle(): void
    {
        $game = Game::query()->find($this->gameId);
        $host = User::query()->find($this->hostUserId);

        if (! $game || ! $host || ! $game->is_duel) {
            return;
        }

        if ($game->players_joined !== 1) {
            return;
        }

        User::query()
            ->where('role', 'user')
            ->where('is_suspended', false)
            ->where('id', '!=', $host->id)
            ->orderBy('id')
            ->chunkById(150, function ($users) use ($game, $host) {
                Notification::send($users, new DuelBattleInviteNotification($game, $host));
            });
    }
}
