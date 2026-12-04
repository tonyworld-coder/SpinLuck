<?php

namespace App\Providers;

use App\Notifications\Channels\WebPushChannel;
use App\Services\WebPushService;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $appUrl = rtrim((string) config('app.url'), '/');

        if ($appUrl !== '' && $appUrl !== 'http://localhost') {
            URL::forceRootUrl($appUrl);
        }

        VerifyEmail::toMailUsing(function (object $notifiable, string $url) {
            $support = (string) config('app.support_email');

            return (new MailMessage)
                ->subject('Verify your SpinLuck email')
                ->greeting('Hello '.($notifiable->name ?? 'there').'!')
                ->line('Thanks for signing up. Tap the button below to verify your email and unlock your wallet, games, and withdrawals.')
                ->action('Verify email address', $url)
                ->line('This link expires in 60 minutes. If the button does not work, copy and paste this URL into your browser:')
                ->line($url)
                ->line('On Gmail, check Spam and Promotions if you do not see this message in your inbox.')
                ->line($support !== ''
                    ? "Need help? Email us at {$support}."
                    : 'Need help? Contact support from the website.');
        });

        Notification::extend('webpush', function ($app) {
            return new WebPushChannel($app->make(WebPushService::class));
        });

        ResetPassword::createUrlUsing(function (object $user, string $token) {
            $base = rtrim(config('app.frontend_url'), '/');

            return $base.'/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->email,
            ]);
        });

        VerifyEmail::createUrlUsing(function (object $notifiable) {
            return URL::temporarySignedRoute(
                'verification.verify',
                now()->addMinutes(60),
                [
                    'id' => $notifiable->getKey(),
                    'hash' => sha1($notifiable->getEmailForVerification()),
                ]
            );
        });
    }
}

