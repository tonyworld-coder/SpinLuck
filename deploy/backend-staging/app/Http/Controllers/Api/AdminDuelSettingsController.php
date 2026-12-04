<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DuelSettingsService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminDuelSettingsController extends Controller
{
    public function show(DuelSettingsService $duelSettings)
    {
        $settings = $duelSettings->getSettings();

        return response()->json([
            'visible' => $settings['visible'],
            'stakes' => $settings['stakes'],
            'allowed_stake_options' => DuelSettingsService::ALLOWED_STAKE_OPTIONS,
            'colors' => \App\Services\HouseColorService::duelColors(),
        ]);
    }

    public function update(Request $request, DuelSettingsService $duelSettings)
    {
        $validated = $request->validate([
            'visible' => 'required|boolean',
            'stakes' => 'required|array|min:1',
            'stakes.*' => ['numeric', Rule::in(DuelSettingsService::ALLOWED_STAKE_OPTIONS)],
        ]);

        $settings = $duelSettings->updateSettings($validated);

        return response()->json([
            'message' => '2-Man Spin settings saved.',
            'visible' => $settings['visible'],
            'stakes' => $settings['stakes'],
        ]);
    }
}
