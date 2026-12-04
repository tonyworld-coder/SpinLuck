<?php

namespace App\Services;

use App\Models\BankAccount;
use App\Models\User;
use App\Models\UserAchievement;
use App\Models\Withdrawal;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class AccountDeletionService
{
    public function assertCanDelete(User $user, bool $acknowledgeForfeitBalance): void
    {
        if ($user->role === 'admin') {
            throw new RuntimeException('Admin accounts cannot be deleted from the app.');
        }

        if ($user->trashed()) {
            throw new RuntimeException('This account is already deleted.');
        }

        $hasActiveWithdrawal = Withdrawal::where('user_id', $user->id)
            ->whereIn('status', ['pending', 'processing'])
            ->exists();

        if ($hasActiveWithdrawal) {
            throw new RuntimeException(
                'You have a withdrawal in progress. Wait until it completes or contact support.'
            );
        }

        $wallet = $user->wallet;
        $available = $wallet ? $wallet->availableBalance() : 0.0;

        if ($available > 0 && ! $acknowledgeForfeitBalance) {
            throw new RuntimeException(
                'You still have available wallet balance. Withdraw it first, or confirm that you forfeit the remaining balance.'
            );
        }

        if ($wallet && (float) $wallet->locked_balance > 0) {
            throw new RuntimeException(
                'Some funds are still locked. Wait for pending activity to finish before deleting your account.'
            );
        }
    }

    public function deleteAndAnonymize(User $user): void
    {
        DB::transaction(function () use ($user) {
            $locked = User::withTrashed()->where('id', $user->id)->lockForUpdate()->firstOrFail();

            if ($locked->trashed()) {
                return;
            }

            $locked->tokens()->delete();

            if ($locked->profile_image && Storage::disk('public')->exists($locked->profile_image)) {
                Storage::disk('public')->delete($locked->profile_image);
            }

            BankAccount::where('user_id', $locked->id)->delete();
            UserAchievement::where('user_id', $locked->id)->delete();

            $suffix = $locked->id.'_'.Str::lower(Str::random(8));
            $anonymousEmail = 'deleted+'.$suffix.'@deleted.spinluck.local';

            $locked->update([
                'name' => 'Deleted user',
                'username' => 'deleted_'.$suffix,
                'email' => $anonymousEmail,
                'phone' => 'deleted_'.$suffix,
                'password' => Hash::make(Str::random(32)),
                'profile_image' => null,
                'referral_code' => null,
                'email_verified_at' => null,
                'remember_token' => null,
            ]);

            $locked->delete();
        });
    }
}
