<?php

namespace App\Notifications\Channels;

use App\Services\WebPushService;
use Illuminate\Notifications\Notification;

class WebPushChannel
{
    public function __construct(
        protected WebPushService $webPush
    ) {}

    public function send(object $notifiable, Notification $notification): void
    {
        if (! method_exists($notification, 'toWebPush')) {
            return;
        }

        /** @var array{title: string, body: string, url?: string, tag?: string, game_id?: int|null} $payload */
        $payload = $notification->toWebPush($notifiable);

        try {
            $this->webPush->sendToUser($notifiable, $payload);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
