<?php

namespace App\Notifications;

use App\Notifications\Concerns\QueuesReliableUserNotification;
use App\Support\UserNotificationChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Notifications\Notification;

class GameEventNotification extends Notification implements ShouldQueue, ShouldQueueAfterCommit
{
    use Queueable;
    use QueuesReliableUserNotification;

    public int $tries;

    /** @var list<int> */
    public array $backoff;

    public function __construct(
        public string $event,
        public string $title,
        public string $message,
        public ?int $gameId = null,
        public array $meta = []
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
     * @return array{title: string, body: string, url: string, tag: string, game_id: int|null}
     */
    public function toWebPush(object $notifiable): array
    {
        $frontend = rtrim(config('app.frontend_url', config('app.url')), '/');
        $url = $this->gameId
            ? "{$frontend}/games/{$this->gameId}"
            : "{$frontend}/dashboard";

        return [
            'title' => $this->title,
            'body' => $this->message,
            'url' => $url,
            'tag' => $this->gameId ? "game-{$this->gameId}" : 'spinluck-event',
            'game_id' => $this->gameId,
        ];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'event' => $this->event,
            'title' => $this->title,
            'message' => $this->message,
            'game_id' => $this->gameId,
            'meta' => $this->meta,
        ];
    }

}
