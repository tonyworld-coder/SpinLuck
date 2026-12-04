<?php

namespace App\Services;

use App\Models\Deposit;
use App\Models\GameChatMessage;
use App\Models\GamePlayer;
use App\Models\User;
use App\Models\UserAchievement;
class AchievementService
{
    /** @return list<string> newly unlocked keys */
    public function syncForUser(User $user): array
    {
        if ($user->role === 'admin') {
            return [];
        }

        $candidates = [];

        if ($user->hasVerifiedEmail()) {
            $candidates[] = 'verified_email';
        }

        if (Deposit::where('user_id', $user->id)->where('status', 'success')->exists()) {
            $candidates[] = 'first_deposit';
        }

        $gamesPlayed = GamePlayer::where('user_id', $user->id)->count();

        if ($gamesPlayed >= 1) {
            $candidates[] = 'first_game';
        }

        if ($gamesPlayed >= 5) {
            $candidates[] = 'five_games';
        }

        if (GamePlayer::where('user_id', $user->id)->where('result', 'winner')->exists()) {
            $candidates[] = 'first_win';
        }

        if (User::where('referred_by_user_id', $user->id)->exists()) {
            $candidates[] = 'referrer';
        }

        if (GameChatMessage::where('user_id', $user->id)->count() >= 10) {
            $candidates[] = 'chatty';
        }

        $existing = UserAchievement::where('user_id', $user->id)
            ->pluck('achievement_key')
            ->all();

        $newKeys = array_values(array_diff($candidates, $existing));

        foreach ($newKeys as $key) {
            UserAchievement::create([
                'user_id' => $user->id,
                'achievement_key' => $key,
                'unlocked_at' => now(),
            ]);
        }

        return $newKeys;
    }

    /** @return list<array{key: string, title: string, description: string, icon: string, unlocked_at: string|null}> */
    public function catalogForUser(User $user): array
    {
        $this->syncForUser($user);

        $unlocked = UserAchievement::where('user_id', $user->id)
            ->get()
            ->keyBy('achievement_key');

        $defs = config('achievements.definitions', []);

        return collect($defs)->map(function ($def, $key) use ($unlocked) {
            $row = $unlocked->get($key);

            return [
                'key' => $key,
                'title' => $def['title'] ?? $key,
                'description' => $def['description'] ?? '',
                'icon' => $def['icon'] ?? '⭐',
                'unlocked_at' => $row?->unlocked_at?->toIso8601String(),
            ];
        })->values()->all();
    }
}
