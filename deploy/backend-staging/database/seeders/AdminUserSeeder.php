<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Wallet;
use Illuminate\Database\Seeder;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $email = env('ADMIN_EMAIL', 'admin@spinluck.test');
        $password = env('ADMIN_PASSWORD', 'password');
        $username = env('ADMIN_USERNAME', 'spinluck_admin');
        $phone = env('ADMIN_PHONE', '08000000000');

        if (app()->environment('production')) {
            $weakEmail = $email === 'admin@spinluck.test';
            $weakPassword = $password === 'password' || strlen($password) < 8;

            if ($weakEmail || $weakPassword) {
                throw new \RuntimeException(
                    'Production seeding requires ADMIN_EMAIL and a strong ADMIN_PASSWORD (min 8 chars) in .env'
                );
            }
        }

        $admin = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => env('ADMIN_NAME', 'SpinLuck Admin'),
                'username' => $username,
                'phone' => $phone,
                'password' => $password,
                'role' => 'admin',
                'email_verified_at' => now(),
            ]
        );

        Wallet::firstOrCreate(
            ['user_id' => $admin->id],
            ['balance' => 0, 'locked_balance' => 0]
        );
    }
}
