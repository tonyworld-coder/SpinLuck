<?php

namespace App\Services;

use App\Models\PlatformSetting;
use Illuminate\Support\Facades\Cache;

class DuelSettingsService
{
    public const SETTING_KEY = 'duel';

    public const ALLOWED_STAKE_OPTIONS = [100, 200, 500, 1000, 2000, 3000, 5000, 7000, 10000];

    private const CACHE_KEY = 'platform_settings:duel:v1';

    /**
     * @return array{visible: bool, stakes: float[], colors: array<int, array{number: int, name: string, color: string}>, always_on: true}
     */
    public function getPublicConfig(): array
    {
        $settings = $this->getSettings();

        return [
            'enabled' => $this->isOperational($settings),
            'visible' => (bool) ($settings['visible'] ?? true),
            'always_on' => true,
            'stakes' => $this->normalizeStakes($settings['stakes'] ?? self::ALLOWED_STAKE_OPTIONS),
            'colors' => HouseColorService::duelColors(),
            'colors_vary_per_game' => true,
            'winner_percentage' => 90,
            'platform_percentage' => 10,
            'join_window_seconds' => (int) config('game.duel_join_window_seconds', 600),
        ];
    }

    public function isOperational(?array $settings = null): bool
    {
        $settings ??= $this->getSettings();

        if (! config('game.duel_enabled', true)) {
            return false;
        }

        return (bool) ($settings['visible'] ?? true);
    }

    public function isVisibleToPlayers(): bool
    {
        return $this->isOperational() && ($this->getSettings()['visible'] ?? true);
    }

    /**
     * @return array{visible: bool, stakes: float[]}
     */
    public function getSettings(): array
    {
        return Cache::remember(self::CACHE_KEY, 30, function () {
            $row = PlatformSetting::query()->find(self::SETTING_KEY);

            if (! $row || ! is_array($row->value)) {
                return [
                    'visible' => true,
                    'stakes' => self::ALLOWED_STAKE_OPTIONS,
                ];
            }

            return [
                'visible' => (bool) ($row->value['visible'] ?? true),
                'stakes' => $this->normalizeStakes($row->value['stakes'] ?? self::ALLOWED_STAKE_OPTIONS),
            ];
        });
    }

    /**
     * @param  array{visible?: bool, stakes?: array<int|float>}  $payload
     * @return array{visible: bool, stakes: float[]}
     */
    public function updateSettings(array $payload): array
    {
        $visible = (bool) ($payload['visible'] ?? true);
        $stakes = $this->normalizeStakes($payload['stakes'] ?? self::ALLOWED_STAKE_OPTIONS);

        if ($stakes === []) {
            $stakes = [100.0];
        }

        PlatformSetting::query()->updateOrCreate(
            ['key' => self::SETTING_KEY],
            ['value' => [
                'visible' => $visible,
                'stakes' => $stakes,
            ]]
        );

        Cache::forget(self::CACHE_KEY);

        return $this->getSettings();
    }

    public function assertStakeAllowed(float $stake): float
    {
        $normalized = round($stake, 2);
        $allowed = $this->normalizeStakes($this->getSettings()['stakes'] ?? self::ALLOWED_STAKE_OPTIONS);

        foreach ($allowed as $option) {
            if (abs($option - $normalized) < 0.01) {
                return $option;
            }
        }

        throw new \RuntimeException('This stake is not available for 2-Man Spin.');
    }

    public function assertHouseAllowed(int $houseNumber): void
    {
        if ($houseNumber < 1 || $houseNumber > count(HouseColorService::duelColors())) {
            throw new \RuntimeException('Pick one of the two colors for this duel.');
        }
    }

    /**
     * @param  array<int|float|string>  $stakes
     * @return float[]
     */
    public function normalizeStakes(array $stakes): array
    {
        $allowedLookup = array_fill_keys(self::ALLOWED_STAKE_OPTIONS, true);
        $normalized = [];

        foreach ($stakes as $stake) {
            $value = (int) round((float) $stake);

            if (! isset($allowedLookup[$value])) {
                continue;
            }

            $normalized[$value] = (float) $value;
        }

        if ($normalized === []) {
            return [100.0];
        }

        ksort($normalized);

        return array_values($normalized);
    }
}
