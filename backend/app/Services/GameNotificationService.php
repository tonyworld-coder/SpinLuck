<?php

namespace App\Services;

use App\Models\Game;
use App\Models\GamePlayer;
use App\Models\User;
use App\Notifications\GameEventNotification;
use App\Services\GameEngine\MegaLotteryMode;

class GameNotificationService
{
    public function notifyPlayer(User $user, string $event, string $title, string $message, ?Game $game = null, array $meta = []): void
    {
        $user->notify(new GameEventNotification(
            $event,
            $title,
            $message,
            $game?->id,
            $meta
        ));
    }

    public function notifyAllPlayers(Game $game, string $event, string $title, string $message, array $meta = []): void
    {
        $userIds = GamePlayer::where('game_id', $game->id)->pluck('user_id')->unique();

        User::whereIn('id', $userIds)->each(function (User $user) use ($game, $event, $title, $message, $meta) {
            $this->notifyPlayer($user, $event, $title, $message, $game, $meta);
        });
    }

    public function joined(User $user, Game $game, array $houseChoices = []): void
    {
        $game->loadMissing('houseSlots');
        $pathLabel = HouseColorService::formatChoicesPath($houseChoices, $game);
        $fee = number_format((float) $game->entry_fee);

        $message = "Your ₦{$fee} stake is locked in for {$game->title}.";

        $message .= ' The game starts when all houses are full.';

        $this->notifyPlayer(
            $user,
            'game_joined',
            'Joined ' . $game->title,
            $message,
            $game,
            [
                'house_choices' => $houseChoices,
                'house_stages' => HouseColorService::displayStagesForGameChoices($game, $houseChoices),
                'house_path_label' => $pathLabel,
                'is_duel' => (bool) $game->is_duel,
            ]
        );
    }

    public function lobbyFull(Game $game): void
    {
        $seconds = (int) ($game->pre_start_seconds ?? config('game.pre_start_seconds', 45));

        $this->notifyAllPlayers(
            $game,
            'lobby_full',
            'Lobby full — ' . $game->title,
            "All houses are full! The game starts in {$seconds} seconds.",
            ['pre_start_seconds' => $seconds]
        );
    }

    public function gameStarting(Game $game): void
    {
        $this->notifyAllPlayers(
            $game,
            'game_starting',
            'Spin starting — ' . $game->title,
            'The spinner is about to run. Open the game now to watch live.'
        );
    }

    public function lobbyCancelled(Game $game, string $reason): void
    {
        $this->notifyAllPlayers(
            $game,
            'lobby_cancelled',
            'Game cancelled — ' . $game->title,
            $reason . ' Your stake has been refunded to your wallet.'
        );
    }

    public function gameResults(Game $game, User $user, string $result, ?GamePlayer $player = null): void
    {
        $player ??= GamePlayer::where('game_id', $game->id)
            ->where('user_id', $user->id)
            ->first();

        $game->loadMissing('houseSlots');
        $choices = $player?->house_choices ?? [];
        $pathLabel = HouseColorService::formatChoicesPath($choices, $game);

        $winnerCount = number_format((int) ($game->winner_count ?? 0));
        $runnerCount = number_format((int) ($game->runner_up_count ?? 0));

        $messages = [
            'winner' => MegaLotteryMode::usesLotteryElimination($game)
                ? "You're one of the {$winnerCount} winners in {$game->title}. Winnings have been credited to your wallet."
                : 'Congratulations! You won in ' . $game->title . '. Winnings have been credited to your wallet.',
            'runner_up' => MegaLotteryMode::usesLotteryElimination($game)
                ? "You're one of the {$runnerCount} runner-ups in {$game->title}. Prize credited to your wallet."
                : 'You finished as a runner-up in ' . $game->title . '. Prize credited to your wallet.',
            'eliminated' => 'You were eliminated in ' . $game->title . '. Better luck in the next game!',
        ];

        if ($result === 'eliminated' && MegaLotteryMode::usesLotteryElimination($game) && $player) {
            $winningHouseId = (int) ($game->rounds()->latest('id')->value('game_house_id') ?? 0);

            if ($winningHouseId > 0 && (int) $player->current_house_id === $winningHouseId) {
                $messages['eliminated'] = "Your color was the draw color in {$game->title}, but only {$winnerCount} players on it are picked at random. You weren't selected this time.";
            } else {
                $messages['eliminated'] = "Not selected for a prize in {$game->title}. Better luck in the next game!";
            }
        }

        $message = $messages[$result] ?? 'Your game has finished.';

        $this->notifyPlayer(
            $user,
            'game_result',
            'Result — ' . $game->title,
            $message,
            $game,
            [
                'result' => $result,
                'house_choices' => $choices,
                'house_stages' => HouseColorService::displayStagesForGameChoices($game, $choices),
                'house_path_label' => $pathLabel,
                'is_duel' => (bool) $game->is_duel,
            ]
        );
    }
}
