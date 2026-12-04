<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\MaintenanceModeService;
use Illuminate\Http\Request;

class AdminMaintenanceModeController extends Controller
{
    public function show(MaintenanceModeService $maintenance)
    {
        return response()->json([
            'enabled' => $maintenance->isEnabled(),
            'message' => $maintenance->getMessage(),
            'testers' => $maintenance->listTesters(),
        ]);
    }

    public function update(Request $request, MaintenanceModeService $maintenance)
    {
        $validated = $request->validate([
            'enabled' => 'required|boolean',
            'message' => 'nullable|string|max:2000',
        ]);

        $settings = $maintenance->updateSettings($validated);

        return response()->json([
            'message' => $settings['enabled']
                ? 'Maintenance mode is ON. Only admins and granted testers can use the app.'
                : 'Maintenance mode is OFF. Tester access has been cleared.',
            'enabled' => $settings['enabled'],
            'message_text' => $settings['message'],
            'testers' => $maintenance->listTesters(),
        ]);
    }

    public function searchUsers(Request $request, MaintenanceModeService $maintenance)
    {
        $validated = $request->validate([
            'q' => 'required|string|min:2|max:100',
        ]);

        return response()->json([
            'results' => $maintenance->searchPlayers($validated['q']),
        ]);
    }

    public function grantTester(Request $request, MaintenanceModeService $maintenance)
    {
        $validated = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
        ]);

        $user = User::query()->findOrFail($validated['user_id']);

        try {
            $maintenance->grantTesterAccess($user);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Tester access granted for '.$user->email.'.',
            'testers' => $maintenance->listTesters(),
        ]);
    }

    public function revokeTester(User $user, MaintenanceModeService $maintenance)
    {
        if ($user->role !== 'user') {
            return response()->json(['message' => 'Only player accounts can be removed from the tester list.'], 422);
        }

        $maintenance->revokeTesterAccess($user);

        return response()->json([
            'message' => 'Tester access removed.',
            'testers' => $maintenance->listTesters(),
        ]);
    }
}
