<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;

class CommunityCache
{
    public static function bustPublicStats(): void
    {
        Cache::forget('community:leaderboard:v1');
        Cache::forget('community:leaderboard:v2');
        Cache::forget('community:leaderboard:v3');
        Cache::forget('community:public_feed:v1');
        Cache::forget('admin:overview:v1');
        Cache::forget('admin:overview:v2');
        Cache::forget('admin:overview:v3');
        Cache::forget('admin:overview:v4');
        Cache::forget('admin:overview:v5');
    }

    public static function bustAnnouncement(): void
    {
        Cache::forget('community:active_announcement:v1');
    }
}
