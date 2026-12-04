<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AccountDeletionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class ProfileController extends Controller
{
    public function show(Request $request)
    {
        return response()->json(
            $request->user()->load('wallet')
        );
    }

    public function update(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => 'required|string|max:255|unique:users,username,' . $user->id,
            'phone' => 'required|string|unique:users,phone,' . $user->id,
        ]);

        $user->update($validated);

        return response()->json([
            'message' => 'Profile updated successfully',
            'user' => $user
        ]);
    }

    public function changePassword(Request $request)
    {
        $validated = $request->validate([
            'current_password' => 'required|string',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = $request->user();

        if (! Hash::check($validated['current_password'], $user->password)) {
            return response()->json([
                'message' => 'Current password is incorrect.',
            ], 422);
        }

        $user->update([
            'password' => $validated['password'],
        ]);

        $user->tokens()->delete();
        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Password updated successfully.',
            'token' => $token,
            'user' => $user,
        ]);
    }

    public function uploadImage(Request $request)
    {
        $request->validate([
            'image' => 'required|image|mimes:jpg,jpeg,png,webp|max:5120',
        ]);

        $user = $request->user();
        $old = $user->profile_image;

        $path = $request->file('image')
            ->store('profile-images', 'public');

        $user->update([
            'profile_image' => $path,
        ]);

        if ($old && Storage::disk('public')->exists($old)) {
            Storage::disk('public')->delete($old);
        }

        $user->refresh();

        return response()->json([
            'message' => 'Profile image uploaded successfully',
            'profile_image' => $user->profile_image,
            'profile_image_url' => $user->profile_image_url,
        ]);
    }

    public function deletionPreview(Request $request)
    {
        $user = $request->user();
        $wallet = $user->wallet;

        return response()->json([
            'role' => $user->role,
            'available_balance' => $wallet ? $wallet->availableBalance() : 0,
            'locked_balance' => $wallet ? (float) $wallet->locked_balance : 0,
        ]);
    }

    public function destroyAccount(Request $request, AccountDeletionService $deletion)
    {
        $validated = $request->validate([
            'password' => 'required|string',
            'confirm' => 'required|string|in:DELETE',
            'acknowledge_forfeit_balance' => 'boolean',
        ]);

        $user = $request->user();

        if (! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'Password is incorrect.',
            ], 422);
        }

        $forfeit = (bool) ($validated['acknowledge_forfeit_balance'] ?? false);

        try {
            $deletion->assertCanDelete($user, $forfeit);
            $deletion->deleteAndAnonymize($user);
        } catch (RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }

        return response()->json([
            'message' => 'Your account has been deleted. Personal data has been removed; transaction records may be kept in anonymized form for legal and fraud prevention purposes.',
        ]);
    }
}
