<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsPlayer
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->role === 'admin') {
            return response()->json([
                'message' => 'This action is not available for admin accounts. Please use a player account.',
            ], 403);
        }

        return $next($request);
    }
}
