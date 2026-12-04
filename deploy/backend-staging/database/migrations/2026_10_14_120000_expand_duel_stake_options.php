<?php

use App\Models\PlatformSetting;
use App\Services\DuelSettingsService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;

return new class extends Migration
{
    public function up(): void
    {
        $row = PlatformSetting::query()->find(DuelSettingsService::SETTING_KEY);

        if (! $row || ! is_array($row->value)) {
            return;
        }

        $service = app(DuelSettingsService::class);
        $merged = $service->normalizeStakes(array_merge(
            $row->value['stakes'] ?? [],
            DuelSettingsService::ALLOWED_STAKE_OPTIONS,
        ));

        $row->update([
            'value' => array_merge($row->value, ['stakes' => $merged]),
        ]);

        Cache::forget('platform_settings:duel:v1');
    }

    public function down(): void
    {
        // Non-destructive expansion — no rollback.
    }
};
