<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PushSubscription;
use App\Services\PushEnableReminderService;
use App\Services\WebPushService;
use Illuminate\Http\Request;

class PushSubscriptionController extends Controller
{
    public function vapidPublicKey(WebPushService $webPush)
    {
        if (! $webPush->isConfigured()) {
            return response()->json([
                'enabled' => false,
                'public_key' => null,
            ]);
        }

        return response()->json([
            'enabled' => true,
            'public_key' => $webPush->publicKey(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'endpoint' => 'required|string|max:2048',
            'keys' => 'required|array',
            'keys.p256dh' => 'required|string',
            'keys.auth' => 'required|string',
            'contentEncoding' => 'nullable|string|max:32',
        ]);

        $user = $request->user();
        $endpoint = $validated['endpoint'];
        $hash = hash('sha256', $endpoint);

        PushSubscription::updateOrCreate(
            ['endpoint_hash' => $hash],
            [
                'user_id' => $user->id,
                'endpoint' => $endpoint,
                'public_key' => $validated['keys']['p256dh'],
                'auth_token' => $validated['keys']['auth'],
                'content_encoding' => $validated['contentEncoding'] ?? 'aesgcm',
                'user_agent' => substr((string) $request->userAgent(), 0, 512),
            ]
        );

        app(PushEnableReminderService::class)->markRemindersRead($user);

        return response()->json(['message' => 'Push subscription saved.']);
    }

    public function syncReminderState(Request $request, PushEnableReminderService $reminders)
    {
        $validated = $request->validate([
            'browser_permission' => 'required|string|in:default,granted,denied',
            'has_local_subscription' => 'sometimes|boolean',
        ]);

        $reminders->syncFromClient(
            $request->user(),
            $validated['browser_permission'],
            (bool) ($validated['has_local_subscription'] ?? false),
        );

        return response()->json(['ok' => true]);
    }

    public function destroyAll(Request $request)
    {
        PushSubscription::where('user_id', $request->user()->id)->delete();

        return response()->json(['message' => 'Push subscriptions removed.']);
    }
}
