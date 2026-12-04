<?php

namespace App\Console;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Console\Kernel as ConsoleKernel;

class Kernel extends ConsoleKernel
{
    /**
     * @var list<class-string<\Illuminate\Console\Command>>
     */
    protected $commands = [
        Commands\FinalizeExpiredLobbies::class,
        Commands\GenerateVapidKeysCommand::class,
        Commands\SimulateGameJoins::class,
        Commands\VerifyPaystackDepositCommand::class,
    ];

    /**
     * Define the application's command schedule.
     */
    protected function schedule(Schedule $schedule): void
    {
        $schedule->command('games:finalize-lobbies')->everyMinute();
        // Credit PalmPay before expiring pending rows in the same minute.
        $schedule->command('deposits:reconcile-palmpay')->everyMinute();
        $schedule->command('deposits:expire-pending')->everyMinute();
    }

    /**
     * Register the commands for the application.
     */
    protected function commands(): void
    {
        $this->load(__DIR__.'/Commands');

        require base_path('routes/console.php');
    }
}
