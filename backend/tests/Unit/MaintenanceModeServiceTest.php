<?php

namespace Tests\Unit;

use App\Models\MaintenanceModeAllowlist;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\MaintenanceModeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MaintenanceModeServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_disabling_maintenance_clears_tester_allowlist(): void
    {
        $player = User::factory()->create(['role' => 'user']);

        MaintenanceModeAllowlist::query()->create(['user_id' => $player->id]);

        PlatformSetting::query()->create([
            'key' => MaintenanceModeService::SETTING_KEY,
            'value' => [
                'enabled' => true,
                'message' => 'Down for maintenance.',
            ],
        ]);

        $service = app(MaintenanceModeService::class);

        $this->assertTrue($service->userCanBypass($player));

        $service->updateSettings(['enabled' => false]);

        $this->assertFalse($service->isEnabled());
        $this->assertDatabaseCount('maintenance_mode_allowlist', 0);
        $this->assertFalse($service->userCanBypass($player));
    }
}
