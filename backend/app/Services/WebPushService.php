<?php

namespace App\Services;

use App\Models\PushSubscription;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;

class WebPushService
{
    public function isConfigured(): bool
    {
        $public = config('webpush.vapid.public_key');
        $private = config('webpush.vapid.private_key');

        return filled($public) && filled($private);
    }

    public function publicKey(): ?string
    {
        return config('webpush.vapid.public_key') ?: null;
    }

    /**
     * @param  array{title: string, body: string, url?: string, tag?: string, game_id?: int|null}  $payload
     */
    public function sendToUser(User $user, array $payload): void
    {
        if (! $this->isConfigured()) {
            return;
        }

        $subscriptions = PushSubscription::where('user_id', $user->id)->get();

        if ($subscriptions->isEmpty()) {
            return;
        }

        $webPush = new WebPush([
            'VAPID' => [
                'subject' => config('webpush.vapid.subject'),
                'publicKey' => config('webpush.vapid.public_key'),
                'privateKey' => config('webpush.vapid.private_key'),
            ],
        ]);

        $json = json_encode([
            'title' => $payload['title'] ?? 'SpinLuck',
            'body' => $payload['body'] ?? '',
            'url' => $payload['url'] ?? rtrim(config('app.frontend_url'), '/').'/dashboard',
            'tag' => $payload['tag'] ?? 'spinluck',
            'game_id' => $payload['game_id'] ?? null,
        ], JSON_UNESCAPED_UNICODE);

        foreach ($subscriptions as $row) {
            try {
                $subscription = Subscription::create([
                    'endpoint' => $row->endpoint,
                    'publicKey' => $row->public_key,
                    'authToken' => $row->auth_token,
                    'contentEncoding' => $row->content_encoding ?: 'aesgcm',
                ]);

                $webPush->queueNotification($subscription, $json);
            } catch (\Throwable $e) {
                Log::warning('Web push queue exception', [
                    'user_id' => $user->id,
                    'message' => $e->getMessage(),
                ]);
            }
        }

        foreach ($webPush->flush() as $report) {
            if ($report->isSuccess()) {
                continue;
            }

            $endpoint = $report->getEndpoint();
            $row = $subscriptions->firstWhere('endpoint', $endpoint);

            if ($report->isSubscriptionExpired() && $row) {
                $row->delete();

                continue;
            }

            Log::warning('Web push failed', [
                'user_id' => $user->id,
                'reason' => $report->getReason(),
            ]);
        }
    }
}
