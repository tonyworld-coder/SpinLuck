<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Wallet;
use App\Services\EmailVerificationService;
use App\Services\MaintenanceModeService;
use App\Services\ReferralCodeService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class AuthController extends Controller
{
    public function register(
        Request $request,
        ReferralCodeService $referrals,
        MaintenanceModeService $maintenance,
        EmailVerificationService $verificationMail,
    )
    {
        if ($maintenance->isEnabled()) {
            return response()->json([
                'message' => $maintenance->getMessage(),
                'maintenance' => true,
            ], 503);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'username' => 'required|string|max:255|unique:users',
            'email' => 'required|email|unique:users',
            'phone' => 'required|unique:users',
            'password' => 'required|min:8|confirmed',
            'referral_code' => 'nullable|string|max:12',
        ]);

        $referrer = null;

        if (! empty($validated['referral_code'])) {
            $referrer = $referrals->resolveReferrer($validated['referral_code']);

            if (! $referrer) {
                return response()->json([
                    'message' => 'Referral code is not valid.',
                ], 422);
            }

            if (! $referrer->hasVerifiedEmail()) {
                return response()->json([
                    'message' => 'This referral code cannot be used yet.',
                ], 422);
            }
        }

        $user = User::create([
            'name' => $request->name,
            'username' => $request->username,
            'email' => $request->email,
            'phone' => $request->phone,
            'password' => $request->password,
            'role' => 'user',
            'referral_code' => $referrals->generateUnique(),
            'referred_by_user_id' => $referrer?->id,
        ]);

        Wallet::create([
            'user_id' => $user->id,
            'balance' => 0,
            'locked_balance' => 0,
        ]);

        $verificationSent = true;

        try {
            $verificationMail->send($user);
        } catch (\Throwable $e) {
            $verificationSent = false;
            \Illuminate\Support\Facades\Log::error('Registration verification email failed', [
                'user_id' => $user->id,
                'email' => $user->email,
                'message' => $e->getMessage(),
            ]);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        $queued = $verificationSent && $verificationMail->usesQueue();

        return response()->json([
            'token' => $token,
            'user' => $user,
            'verification_email_sent' => $verificationSent,
            'verification_email_queued' => $queued,
            'message' => $verificationSent
                ? ($queued
                    ? 'Account created. We are sending your verification email — check Spam/Promotions in a minute.'
                    : null)
                : 'Account created, but we could not send the verification email from the server. Use Resend on the next screen or contact support.',
        ]);
    }

    public function login(Request $request, MaintenanceModeService $maintenance)
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $request->email)->first();

        if ($user?->trashed()) {
            return response()->json([
                'message' => 'This account has been deleted.',
            ], 401);
        }

        if (! $user || ! Hash::check($request->password, $user->password)) {
            return response()->json([
                'message' => 'Invalid credentials',
            ], 401);
        }

        if ($user->is_suspended) {
            return response()->json([
                'message' => 'This account has been suspended. Contact support if you need help.',
            ], 403);
        }

        if ($maintenance->isEnabled() && ! $maintenance->userCanBypass($user)) {
            return response()->json([
                'message' => $maintenance->getMessage(),
                'maintenance' => true,
            ], 503);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user,
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->tokens()->delete();

        return response()->json([
            'message' => 'Logged out',
        ]);
    }

    public function me(Request $request, ReferralCodeService $referrals, MaintenanceModeService $maintenance)
    {
        $user = $request->user()->load('wallet');

        if ($user->role !== 'admin' && $user->is_suspended) {
            $user->tokens()->delete();

            return response()->json([
                'message' => 'This account has been suspended. Contact support if you need help.',
            ], 403);
        }

        if (! $user->referral_code && $user->role === 'user') {
            $user->update(['referral_code' => $referrals->generateUnique()]);
            $user->refresh();
        }

        $payload = $user->toArray();

        if ($user->role === 'admin') {
            $payload['player_wallets_balance_total'] = Wallet::sumPlayerBalances();
            $payload['registered_players_total'] = User::query()->where('role', 'user')->count();
        }

        $payload['maintenance_mode'] = $maintenance->isEnabled();
        $payload['maintenance_bypass'] = $maintenance->userCanBypass($user);
        if ($maintenance->isEnabled()) {
            $payload['maintenance_message'] = $maintenance->getMessage();
        }

        return response()->json($payload);
    }
}
