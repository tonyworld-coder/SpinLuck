<?php

namespace App\Services;

use App\Models\User;
use App\Notifications\ActivityNotification;
use Illuminate\Support\Facades\Log;

class PushEnableReminderService
{
    public function syncFromClient(User $user, string $browserPermission, bool $hasLocalSubscription): void
    {
        if ($this->shouldSkip($user, $browserPermission, $hasLocalSubscription)) {
            $this->markRemindersRead($user);

            return;
        }

        if ($this->hasRecentReminder($user)) {
            return;
        }

        try {
            $user->notifyNow(new ActivityNotification(
                'push_enable_reminder',
                'Turn on browser alerts',
                'Get game, wallet, and win updates when SpinLuck is in the background. Open your profile to enable.',
                '/profile',
                [
                    'action_path' => '/profile',
                    'profile_tab' => 'account',
                    'highlight' => 'push',
                ]
            ));
        } catch (\Throwable $e) {
            Log::warning('Push enable reminder failed', [
                'user_id' => $user->id,
                'message' => $e->getMessage(),
            ]);
        }
    }

    public function markRemindersRead(User $user): void
    {
        $user->unreadNotifications()
            ->where('data->event', 'push_enable_reminder')
            ->get()
            ->markAsRead();
    }

    private function shouldSkip(User $user, string $browserPermission, bool $hasLocalSubscription): bool
    {
        if ($browserPermission === 'granted' && ($hasLocalSubscription || $user->pushSubscriptions()->exists())) {
            return true;
        }

        return false;
    }

    private function hasRecentReminder(User $user): bool
    {
        return $user->notifications()
            ->where('data->event', 'push_enable_reminder')
            ->where('created_at', '>', now()->subDays(7))
            ->exists();
    }
}
