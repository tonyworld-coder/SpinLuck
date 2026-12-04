<?php

namespace App\Support;

use App\Models\User;
use App\Services\WebPushService;

class UserNotificationChannels
{
    /**
     * In-app bell + optional web push only.
     *
     * Account email (verify, password reset) uses Laravel auth notifications + MAIL_* — not this helper.
     *
     * @return list<string>
     */
    public static function for(User $user): array
    {
        $channels = ['database'];

        $webPush = app(WebPushService::class);

        if ($webPush->isConfigured() && $user->pushSubscriptions()->exists()) {
            $channels[] = 'webpush';
        }

        return $channels;
    }
}
