<?php

namespace App\Services;

use App\Models\MaintenanceModeAllowlist;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
class MaintenanceModeService
{
    public const SETTING_KEY = 'maintenance';

    private const CACHE_KEY = 'platform_settings:maintenance:v1';

    public const DEFAULT_MESSAGE = 'SpinLuck is under maintenance. We are making improvements and will be back shortly. Thank you for your patience.';

    public function isEnabled(): bool
    {
        return (bool) ($this->getSettings()['enabled'] ?? false);
    }

    public function getMessage(): string
    {
        $message = trim((string) ($this->getSettings()['message'] ?? ''));

        return $message !== '' ? $message : self::DEFAULT_MESSAGE;
    }

    /**
     * @return array{enabled: bool, message: string}
     */
    public function getSettings(): array
    {
        return Cache::remember(self::CACHE_KEY, 15, function () {
            $row = PlatformSetting::query()->find(self::SETTING_KEY);

            if (! $row || ! is_array($row->value)) {
                return [
                    'enabled' => false,
                    'message' => self::DEFAULT_MESSAGE,
                ];
            }

            return [
                'enabled' => (bool) ($row->value['enabled'] ?? false),
                'message' => trim((string) ($row->value['message'] ?? '')) ?: self::DEFAULT_MESSAGE,
            ];
        });
    }

    public function getPublicStatus(): array
    {
        return [
            'enabled' => $this->isEnabled(),
            'message' => $this->getMessage(),
        ];
    }

    public function userCanBypass(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        if ($user->role === 'admin') {
            return true;
        }

        if ($user->role !== 'user') {
            return false;
        }

        return MaintenanceModeAllowlist::query()
            ->where('user_id', $user->id)
            ->exists();
    }

    /**
     * @param  array{enabled: bool, message?: string|null}  $payload
     * @return array{enabled: bool, message: string}
     */
    public function updateSettings(array $payload): array
    {
        $wasEnabled = $this->isEnabled();
        $enabled = (bool) ($payload['enabled'] ?? false);
        $message = trim((string) ($payload['message'] ?? $this->getMessage()));
        if ($message === '') {
            $message = self::DEFAULT_MESSAGE;
        }

        PlatformSetting::query()->updateOrCreate(
            ['key' => self::SETTING_KEY],
            ['value' => [
                'enabled' => $enabled,
                'message' => $message,
            ]]
        );

        Cache::forget(self::CACHE_KEY);

        if ($wasEnabled && ! $enabled) {
            $this->clearAllowlist();
        }

        return $this->getSettings();
    }

    public function clearAllowlist(): void
    {
        MaintenanceModeAllowlist::query()->delete();
    }

    public function grantTesterAccess(User $user): void
    {
        if ($user->role !== 'user') {
            throw new \InvalidArgumentException('Only player accounts can be granted maintenance access.');
        }

        MaintenanceModeAllowlist::query()->firstOrCreate([
            'user_id' => $user->id,
        ]);
    }

    public function revokeTesterAccess(User $user): void
    {
        MaintenanceModeAllowlist::query()->where('user_id', $user->id)->delete();
    }

    /**
     * @return list<array{id: int, name: string, email: string, phone: string|null, username: string}>
     */
    public function listTesters(): array
    {
        return MaintenanceModeAllowlist::query()
            ->with(['user:id,name,email,phone,username,role'])
            ->orderByDesc('created_at')
            ->get()
            ->map(function (MaintenanceModeAllowlist $row) {
                $user = $row->user;
                if (! $user || $user->role !== 'user') {
                    return null;
                }

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'username' => $user->username,
                    'granted_at' => $row->created_at?->toIso8601String(),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    /**
     * @return list<array{id: int, name: string, email: string, phone: string|null, username: string, on_allowlist: bool}>
     */
    public function searchPlayers(?string $search, int $limit = 15): array
    {
        $query = User::query()
            ->where('role', 'user')
            ->orderByDesc('id')
            ->limit(max(1, min($limit, 25)));

        if ($search !== null && trim($search) !== '') {
            $term = '%'.addcslashes(trim($search), '%_').'%';
            $query->where(function ($q) use ($term) {
                $q->where('email', 'like', $term)
                    ->orWhere('phone', 'like', $term)
                    ->orWhere('name', 'like', $term)
                    ->orWhere('username', 'like', $term);
            });
        } else {
            return [];
        }

        $allowlisted = MaintenanceModeAllowlist::query()
            ->pluck('user_id')
            ->flip();

        return $query
            ->get(['id', 'name', 'email', 'phone', 'username'])
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'username' => $user->username,
                'on_allowlist' => $allowlisted->has($user->id),
            ])
            ->all();
    }

    public function assertLoginAllowed(User $user): void
    {
        if (! $this->isEnabled()) {
            return;
        }

        if ($this->userCanBypass($user)) {
            return;
        }

        throw new \RuntimeException($this->getMessage());
    }
}
