<?php

namespace App\Http\Middleware;

use App\Services\MaintenanceModeService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAppAvailable
{
    public function handle(Request $request, Closure $next): Response
    {
        $maintenance = app(MaintenanceModeService::class);

        if (! $maintenance->isEnabled()) {
            return $next($request);
        }

        $user = $request->user();

        if ($user && $maintenance->userCanBypass($user)) {
            return $next($request);
        }

        return response()->json([
            'message' => $maintenance->getMessage(),
            'maintenance' => true,
        ], 503);
    }
}
