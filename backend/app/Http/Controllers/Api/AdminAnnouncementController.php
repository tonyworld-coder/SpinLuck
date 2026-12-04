<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use Illuminate\Http\Request;
use App\Support\CommunityCache;

class AdminAnnouncementController extends Controller
{
    public function index()
    {
        return Announcement::with('creator:id,name')
            ->latest()
            ->paginate(20);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:120',
            'body' => 'required|string|max:2000',
            'tone' => 'nullable|in:info,success,warning',
            'is_active' => 'boolean',
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date|after_or_equal:starts_at',
        ]);

        $announcement = Announcement::create([
            ...$validated,
            'tone' => $validated['tone'] ?? 'info',
            'is_active' => $validated['is_active'] ?? true,
            'created_by' => $request->user()->id,
        ]);

        CommunityCache::bustAnnouncement();

        return response()->json([
            'message' => 'Announcement created',
            'announcement' => $announcement,
        ], 201);
    }

    public function update(Request $request, Announcement $announcement)
    {
        $validated = $request->validate([
            'title' => 'sometimes|string|max:120',
            'body' => 'sometimes|string|max:2000',
            'tone' => 'sometimes|in:info,success,warning',
            'is_active' => 'boolean',
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date|after_or_equal:starts_at',
        ]);

        $announcement->update($validated);

        CommunityCache::bustAnnouncement();

        return response()->json([
            'message' => 'Announcement updated',
            'announcement' => $announcement->fresh(),
        ]);
    }

    public function destroy(Announcement $announcement)
    {
        $announcement->delete();

        CommunityCache::bustAnnouncement();

        return response()->json([
            'message' => 'Announcement deleted',
        ]);
    }
}
