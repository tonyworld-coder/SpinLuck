<?php

namespace App\Services;

use App\Models\Game;
use App\Support\CommunityCache;
use App\Models\GameEntry;
use App\Models\GamePlayer;
use Illuminate\Support\Facades\DB;

class GameCancellationService
{
    public function __construct(
        protected GameNotificationService $notifications
    ) {}

    public function cancel(Game $game, string $reason): void
    {
        $shouldNotify = false;

        DB::transaction(function () use ($game, $reason, &$shouldNotify) {
            $game = Game::where('id', $game->id)->lockForUpdate()->first();

            if (! $game || in_array($game->status, ['completed', 'cancelled'], true)) {
                return;
            }

            $players = GamePlayer::where('game_id', $game->id)->get();

            foreach ($players as $player) {
                $entry = $player->game_entry_id
                    ? GameEntry::where('id', $player->game_entry_id)->lockForUpdate()->first()
                    : GameEntry::where('game_id', $game->id)
                        ->where('user_id', $player->user_id)
                        ->lockForUpdate()
                        ->first();

                if ($entry && $entry->status === 'refunded') {
                    continue;
                }

                $pathLabel = HouseColorService::formatChoicesPath($player->house_choices ?? []);

                WalletService::credit(
                    $player->user_id,
                    (float) $game->entry_fee,
                    'refund',
                    'Refund: "' . $game->title . '"' . ($pathLabel !== '' ? ' — ' . $pathLabel : '') . ' — ' . $reason
                );

                $player->update(['result' => 'eliminated']);

                if ($entry) {
                    $entry->update(['status' => 'refunded']);
                }
            }

            $game->update([
                'status' => 'cancelled',
                'cancellation_reason' => $reason,
                'ended_at' => now(),
            ]);

            $shouldNotify = $players->isNotEmpty();
        });

        if ($shouldNotify) {
            $this->notifications->lobbyCancelled($game->fresh(), $reason);
            CommunityCache::bustPublicStats();
        }
    }
}
