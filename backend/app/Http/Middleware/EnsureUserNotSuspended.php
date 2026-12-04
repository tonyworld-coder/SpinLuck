<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserNotSuspended
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->role !== 'admin' && $user->is_suspended) {
            return response()->json([
                'message' => 'This account has been suspended. Contact support if you need help.',
            ], 403);
        }

        return $next($request);
    }
}
