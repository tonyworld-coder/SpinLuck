<?php

namespace App\Notifications;

use App\Models\Game;
use App\Models\User;
use App\Notifications\Concerns\QueuesReliableUserNotification;
use App\Support\UserNotificationChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Notifications\Notification;

class DuelBattleInviteNotification extends Notification implements ShouldQueue, ShouldQueueAfterCommit
{
    use Queueable;
    use QueuesReliableUserNotification;

    public int $tries;

    /** @var list<int> */
    public array $backoff;

    public function __construct(
        public Game $game,
        public User $host,
    ) {
        $this->tries = $this->notificationTries();
        $this->backoff = $this->notificationBackoff();
        $this->onQueue(config('notifications.queue', 'default'));
    }

    public function via(object $notifiable): array
    {
        return UserNotificationChannels::for($notifiable);
    }

    /**
     * @return array{title: string, body: string, url: string, tag: string, game_id: int}
     */
    public function toWebPush(object $notifiable): array
    {
        $frontend = rtrim(config('app.frontend_url', config('app.url')), '/');
        $fee = number_format((float) $this->game->entry_fee, 0);
        $host = $this->host->username ?? 'A player';

        return [
            'title' => "₦{$fee} 2-player battle",
            'body' => "@{$host} is waiting for an opponent. Join and battle!",
            'url' => "{$frontend}/two-man-spin",
            'tag' => 'duel-invite-'.$this->game->id,
            'game_id' => $this->game->id,
        ];
    }

    public function toArray(object $notifiable): array
    {
        $fee = number_format((float) $this->game->entry_fee, 0);
        $host = $this->host->username ?? 'A player';

        return [
            'event' => 'duel_battle_invite',
            'title' => "₦{$fee} battle — join now?",
            'message' => "@{$host} staked ₦{$fee} on 2-Players Game and is waiting for an opponent. "
                . 'Pick the other color and spin for the pot!',
            'game_id' => $this->game->id,
            'meta' => [
                'entry_fee' => (float) $this->game->entry_fee,
                'host_username' => $this->host->username,
                'host_user_id' => $this->host->id,
            ],
        ];
    }

}
