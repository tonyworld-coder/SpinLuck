<?php

namespace App\Notifications;

use App\Services\WebPushService;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class GameEventNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $event,
        public string $title,
        public string $message,
        public ?int $gameId = null,
        public array $meta = []
    ) {}

    public function via(object $notifiable): array
    {
        $channels = ['database'];

        $webPush = app(WebPushService::class);

        if ($webPush->isConfigured() && $notifiable->pushSubscriptions()->exists()) {
            $channels[] = 'webpush';
        }

        if (! empty($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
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

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject($this->title)
            ->line($this->message);

        if (! empty($this->meta['house_path_label'])) {
            $mail->line('Your color path: ' . $this->meta['house_path_label']);
        }

        if ($this->gameId) {
            $frontend = rtrim(config('app.frontend_url', config('app.url')), '/');
            $mail->action('View game', "{$frontend}/games/{$this->gameId}");
        }

        return $mail;
    }
}
