<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\EmailVerificationService;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class EmailVerificationController extends Controller
{
    public function verify(Request $request, string $id, string $hash)
    {
        $user = User::findOrFail($id);

        if (! hash_equals($hash, sha1($user->getEmailForVerification()))) {
            return $this->redirectToFrontend('invalid');
        }

        if ($user->hasVerifiedEmail()) {
            return $this->redirectToFrontend('already');
        }

        $user->markEmailAsVerified();
        event(new Verified($user));

        return $this->redirectToFrontend('success');
    }

    public function send(Request $request, EmailVerificationService $verificationMail)
    {
        if ($request->user()->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Email is already verified.',
            ], 422);
        }

        try {
            $verificationMail->send($request->user());
        } catch (\Throwable $e) {
            Log::error('Verification email send failed', [
                'user_id' => $request->user()->id,
                'message' => $e->getMessage(),
            ]);

            $support = config('app.support_email', 'support@spinluck.ng');

            return response()->json([
                'message' => "We could not send the email from the server (mail is not configured or rejected). Please try again later or email {$support}.",
                'verification_email_sent' => false,
            ], 503);
        }

        $queued = $verificationMail->usesQueue();

        return response()->json([
            'message' => $queued
                ? 'We are sending a verification link to your email. It may take a minute — check Spam and Promotions on Gmail.'
                : 'We sent a new verification link to your email. Check Spam and Promotions on Gmail.',
            'verification_email_sent' => true,
            'verification_email_queued' => $queued,
        ]);
    }

    private function redirectToFrontend(string $status)
    {
        $base = rtrim(config('app.frontend_url'), '/');

        return redirect($base.'/verify-email?status='.$status);
    }
}
