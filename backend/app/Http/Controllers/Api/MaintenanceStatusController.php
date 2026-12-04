<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\MaintenanceModeService;
use Illuminate\Http\Request;

class MaintenanceStatusController extends Controller
{
    public function show(MaintenanceModeService $maintenance, Request $request)
    {
        $payload = $maintenance->getPublicStatus();

        $user = $request->user('sanctum');
        if ($user) {
            $payload['bypass'] = $maintenance->userCanBypass($user);
        }

        return response()->json($payload);
    }
}
