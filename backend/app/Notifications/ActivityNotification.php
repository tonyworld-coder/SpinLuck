<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** In-app bell + web push only (no Gmail). Auth mail uses MAIL_* separately. */
class ActivityNotification extends Notification
{
    public function __construct(
        public string $event,
        public string $title,
        public string $message,
        public string $actionPath = '/wallet',
        public array $meta = [],
    ) {}

    public function via(object $notifiable): array
    {
        $channels = ['database'];

        $webPush = app(\App\Services\WebPushService::class);

        if ($webPush->isConfigured() && $notifiable->pushSubscriptions()->exists()) {
            $channels[] = 'webpush';
        }

        return $channels;
    }

    protected function actionUrl(): string
    {
        $frontend = rtrim(config('app.frontend_url', config('app.url')), '/');
        $path = ltrim($this->actionPath, '/');

        return "{$frontend}/{$path}";
    }

    /**
     * @return array{title: string, body: string, url: string, tag: string, game_id: null}
     */
    public function toWebPush(object $notifiable): array
    {
        return [
            'title' => $this->title,
            'body' => $this->message,
            'url' => $this->actionUrl(),
            'tag' => 'activity-'.$this->event,
            'game_id' => null,
        ];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'event' => $this->event,
            'title' => $this->title,
            'message' => $this->message,
            'game_id' => null,
            'action_path' => $this->actionPath,
            'meta' => $this->meta,
        ];
    }

}
