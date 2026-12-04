<?php

namespace App\Notifications\Concerns;

trait QueuesReliableUserNotification
{
    public function viaQueues(): array
    {
        $queue = config('notifications.queue', 'default');

        return [
            'database' => $queue,
            'mail' => $queue,
            'webpush' => $queue,
        ];
    }

    public function retryUntil(): \DateTime
    {
        return now()->addHours(6);
    }

    protected function notificationTries(): int
    {
        return max(1, (int) config('notifications.tries', 5));
    }

    /**
     * @return list<int>
     */
    protected function notificationBackoff(): array
    {
        $backoff = config('notifications.backoff_seconds', [30, 60, 120, 300, 600]);

        return is_array($backoff) && $backoff !== [] ? $backoff : [60, 120, 300];
    }
}
