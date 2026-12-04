<?php

use App\Models\PlatformSetting;
use App\Services\DuelSettingsService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;

return new class extends Migration
{
    public function up(): void
    {
        $service = app(DuelSettingsService::class);
        $fullList = $service->normalizeStakes(DuelSettingsService::ALLOWED_STAKE_OPTIONS);

        $row = PlatformSetting::query()->find(DuelSettingsService::SETTING_KEY);

        if (! $row || ! is_array($row->value)) {
            PlatformSetting::query()->updateOrCreate(
                ['key' => DuelSettingsService::SETTING_KEY],
                [
                    'value' => [
                        'visible' => true,
                        'stakes' => $fullList,
                    ],
                ]
            );
        } else {
            $merged = $service->normalizeStakes(array_merge(
                [100],
                $row->value['stakes'] ?? [],
                DuelSettingsService::ALLOWED_STAKE_OPTIONS,
            ));

            $row->update([
                'value' => array_merge($row->value, ['stakes' => $merged]),
            ]);
        }

        Cache::forget('platform_settings:duel:v1');
    }

    public function down(): void
    {
        // Non-destructive — keep expanded stake list.
    }
};
