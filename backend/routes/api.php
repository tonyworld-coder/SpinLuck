<?php

use App\Http\Controllers\Api\AdminAnnouncementController;
use App\Http\Controllers\Api\AdminOverviewController;
use App\Http\Controllers\Api\AdminUserController;
use App\Http\Controllers\Api\AdminWithdrawalController;
use App\Http\Controllers\Api\CommunityController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\EmailVerificationController;
use App\Http\Controllers\Api\BankAccountController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DepositController;
use App\Http\Controllers\Api\GameChatController;
use App\Http\Controllers\Api\GameController;
use App\Http\Controllers\Api\GamePlanController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\PushSubscriptionController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Api\PaystackBankController;
use App\Http\Controllers\Api\PaystackWebhookController;
use App\Http\Controllers\Api\PaymentConfigController;
use App\Http\Controllers\Api\PaymentQuoteController;
use App\Http\Controllers\Api\PalmPayBankController;
use App\Http\Controllers\Api\PalmPayWebhookController;
use App\Http\Controllers\Api\AdminDuelSettingsController;
use App\Http\Controllers\Api\AdminMaintenanceModeController;
use App\Http\Controllers\Api\MaintenanceStatusController;
use App\Http\Controllers\Api\DuelController;
use App\Http\Controllers\Api\WinCelebrationController;
use App\Http\Controllers\Api\ShopController;
use App\Http\Controllers\Api\WithdrawalController;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [PasswordResetController::class, 'forgot']);
    Route::post('/reset-password', [PasswordResetController::class, 'reset']);
});

Route::post('/paystack/webhook', [PaystackWebhookController::class, 'handle']);
Route::post('/palmpay/webhook/payin', [PalmPayWebhookController::class, 'payin']);
Route::post('/palmpay/webhook/payout', [PalmPayWebhookController::class, 'payout']);

Route::get('/maintenance/status', [MaintenanceStatusController::class, 'show']);

Route::get('/shop/products', [ShopController::class, 'index']);
Route::get('/shop/products/{shopProduct:slug}', [ShopController::class, 'show']);

Route::middleware('throttle:30,1')->group(function () {
    Route::post('/shop/checkout', [ShopController::class, 'checkout']);
    Route::post('/shop/verify', [ShopController::class, 'verify']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/email/verification-notification', [EmailVerificationController::class, 'send'])
        ->middleware('throttle:6,1');

    Route::get('/profile/deletion-preview', [ProfileController::class, 'deletionPreview']);
    Route::post('/profile/delete-account', [ProfileController::class, 'destroyAccount']);

    Route::middleware(['verified', 'not_suspended'])->group(function () {
        Route::middleware('admin')->group(function () {
            Route::get('/admin/overview', AdminOverviewController::class);
            Route::get('/admin/users/export', [AdminUserController::class, 'export']);
            Route::get('/admin/admins', [AdminUserController::class, 'admins']);
            Route::get('/admin/users', [AdminUserController::class, 'index']);
            Route::get('/admin/users/{user}', [AdminUserController::class, 'show']);
            Route::post('/admin/users/{user}/suspension', [AdminUserController::class, 'updateSuspension']);
            Route::post('/admin/users/{user}/verify-email', [AdminUserController::class, 'verifyEmail']);
            Route::post('/admin/users/{user}/role', [AdminUserController::class, 'updateRole']);
            Route::get('/admin/withdrawals/pending-count', [AdminWithdrawalController::class, 'pendingCount']);
            Route::get('/admin/withdrawals', [AdminWithdrawalController::class, 'index']);
            Route::post('/admin/withdrawals/{withdrawal}/retry', [AdminWithdrawalController::class, 'retry']);
            Route::post('/admin/withdrawals/{withdrawal}/reject', [AdminWithdrawalController::class, 'reject']);
            Route::get('/admin/announcements', [AdminAnnouncementController::class, 'index']);
            Route::post('/admin/announcements', [AdminAnnouncementController::class, 'store']);
            Route::put('/admin/announcements/{announcement}', [AdminAnnouncementController::class, 'update']);
            Route::delete('/admin/announcements/{announcement}', [AdminAnnouncementController::class, 'destroy']);
            Route::get('/admin/duel-settings', [AdminDuelSettingsController::class, 'show']);
            Route::put('/admin/duel-settings', [AdminDuelSettingsController::class, 'update']);
            Route::get('/admin/maintenance', [AdminMaintenanceModeController::class, 'show']);
            Route::put('/admin/maintenance', [AdminMaintenanceModeController::class, 'update']);
            Route::get('/admin/maintenance/search', [AdminMaintenanceModeController::class, 'searchUsers']);
            Route::post('/admin/maintenance/testers', [AdminMaintenanceModeController::class, 'grantTester']);
            Route::delete('/admin/maintenance/testers/{user}', [AdminMaintenanceModeController::class, 'revokeTester']);
            Route::post('/games', [GameController::class, 'store']);
            Route::post('/games/{game}/cancel', [GameController::class, 'cancel']);
            Route::delete('/games/{game}', [GameController::class, 'destroy']);
        });

        Route::middleware('app_available')->group(function () {
        Route::get('/dashboard/stats', [DashboardController::class, 'stats']);
        Route::get('/dashboard/feature-loves', [DashboardController::class, 'featureLoves']);
        Route::post('/dashboard/feature-loves/toggle', [DashboardController::class, 'toggleFeatureLove']);
        Route::get('/community/leaderboard', [CommunityController::class, 'leaderboard']);
        Route::get('/community/player-insights', [CommunityController::class, 'playerInsights']);
        Route::get('/community/achievements', [CommunityController::class, 'achievements']);
        Route::get('/community/public-feed', [CommunityController::class, 'publicFeed']);
        Route::get('/announcements/active', [CommunityController::class, 'activeAnnouncement']);
        Route::get('/referral', [CommunityController::class, 'referral']);

        Route::get('/push/vapid-public-key', [PushSubscriptionController::class, 'vapidPublicKey']);
        Route::post('/push/subscriptions', [PushSubscriptionController::class, 'store']);
        Route::post('/push/reminder-sync', [PushSubscriptionController::class, 'syncReminderState']);
        Route::delete('/push/subscriptions', [PushSubscriptionController::class, 'destroyAll']);

        Route::get('/transactions', [TransactionController::class, 'index']);

        Route::get('/profile', [ProfileController::class, 'show']);
        Route::put('/profile', [ProfileController::class, 'update']);
        Route::post('/profile/password', [ProfileController::class, 'changePassword']);
        Route::post('/profile/image', [ProfileController::class, 'uploadImage']);

        Route::get('/bank-accounts', [BankAccountController::class, 'index']);

        Route::middleware('player')->group(function () {
            Route::get('/payments/config', [PaymentConfigController::class, 'show']);
            Route::get('/payments/quote', [PaymentQuoteController::class, 'show']);
            Route::get('/paystack/banks', [PaystackBankController::class, 'index']);
            Route::get('/palmpay/banks', [PalmPayBankController::class, 'index']);
            Route::post('/bank-accounts', [BankAccountController::class, 'store']);
            Route::delete('/bank-accounts/{bankAccount}', [BankAccountController::class, 'destroy']);

            Route::post('/withdrawals', [WithdrawalController::class, 'store']);
            Route::get('/withdrawals', [WithdrawalController::class, 'index']);

            Route::post('/deposits/initialize', [DepositController::class, 'initialize'])
                ->withoutMiddleware([ThrottleRequests::class.':api']);
            Route::post('/deposits/cancel', [DepositController::class, 'cancel'])
                ->withoutMiddleware([ThrottleRequests::class.':api']);
            Route::post('/deposits/verify', [DepositController::class, 'verify'])
                ->withoutMiddleware([ThrottleRequests::class.':api']);

            Route::post('/games/join', [GameController::class, 'join']);
        });

        Route::get('/wallet/balance', [WalletController::class, 'balance']);
        Route::get('/wallet', [WalletController::class, 'index']);

        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
        Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead']);
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

        Route::get('/game-plans', [GamePlanController::class, 'index']);
        Route::get('/game-plans/{gamePlan}', [GamePlanController::class, 'show']);

        Route::middleware('throttle:duel_poll')->group(function () {
            Route::get('/games/duel/config', [DuelController::class, 'config']);
            Route::get('/games/duel/waiting', [DuelController::class, 'waiting']);
        });
        Route::post('/games/duel/match', [DuelController::class, 'match']);

        Route::get('/games/lobby', [GameController::class, 'lobby']);
        Route::get('/games/open', [GameController::class, 'openForPlayer']);
        Route::get('/games/history', [GameController::class, 'history']);
        Route::get('/wins/celebrations', [WinCelebrationController::class, 'index']);
        Route::post('/wins/celebrations/{gamePlayer}/dismiss', [WinCelebrationController::class, 'dismiss']);
        Route::get('/games', [GameController::class, 'index']);
        Route::get('/games/{game}', [GameController::class, 'show']);
        Route::get('/games/{game}/chat', [GameChatController::class, 'index']);
        Route::post('/games/{game}/chat', [GameChatController::class, 'store']);
        Route::post('/games/{game}/chat/{message}/reactions', [GameChatController::class, 'react']);

        });
    });
});
