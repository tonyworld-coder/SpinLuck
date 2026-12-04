<?php

namespace App\Services;

use App\Models\Game;
use App\Models\GameHouse;
use App\Jobs\BroadcastDuelBattleInviteJob;
use App\Models\GamePlayer;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class DuelMatchService
{
    public function __construct(
        protected DuelGameFactory $factory,
        protected GameJoinService $joinService,
        protected GameLobbyService $lobby,
    ) {}

    /**
     * @return array{game: Game, message: string, matched: bool}
     */
    public function match(User $user, int $houseNumber, float $entryFee): array
    {
        $this->assertNotAlreadyWaiting($user, $entryFee);

        $houseChoices = [1 => $houseNumber, '1' => $houseNumber];

        return DB::transaction(function () use ($user, $houseNumber, $entryFee, $houseChoices) {
            $game = $this->findJoinableLobby($houseNumber, $entryFee, $user->id);

            if ($game) {
                $result = $this->joinService->join($user, $game, $houseChoices);

                return [
                    'game' => $result['game'],
                    'message' => 'Opponent found! '.$result['message'],
                    'matched' => true,
                ];
            }

            $this->assertColorNotTakenOnWaitingLobby($houseNumber, $entryFee, $user->id);

            $game = $this->factory->createOpenLobby($entryFee);
            $result = $this->joinService->join($user, $game, $houseChoices);

            $freshGame = $result['game']->fresh();

            if ($freshGame && (int) $freshGame->players_joined === 1) {
                BroadcastDuelBattleInviteJob::dispatch($freshGame->id, $user->id);
            }

            return [
                'game' => $result['game'],
                'message' => 'Waiting for an opponent with a different color…',
                'matched' => false,
            ];
        });
    }

    protected function assertNotAlreadyWaiting(User $user, float $entryFee): void
    {
        $waiting = GamePlayer::query()
            ->where('user_id', $user->id)
            ->whereHas('game', function ($q) use ($entryFee) {
                $q->where('is_duel', true)
                    ->whereEntryFee($entryFee)
                    ->whereIn('status', GameLobbyService::OPEN_STATUSES)
                    ->where('players_joined', 1);
            })
            ->exists();

        if ($waiting) {
            throw new RuntimeException(
                'You already have a 2-Players Game waiting for an opponent. Open that game or wait for a match.'
            );
        }
    }

    protected function assertColorNotTakenOnWaitingLobby(int $houseNumber, float $entryFee, int $userId): void
    {
        $waitingGames = Game::query()
            ->where('is_duel', true)
            ->whereEntryFee($entryFee)
            ->whereIn('status', GameLobbyService::OPEN_STATUSES)
            ->where('players_joined', 1)
            ->where('join_deadline_at', '>', now())
            ->get();

        foreach ($waitingGames as $game) {
            if (GamePlayer::where('game_id', $game->id)->where('user_id', $userId)->exists()) {
                continue;
            }

            $house = GameHouse::query()
                ->where('game_id', $game->id)
                ->where('stage', 1)
                ->where('house_number', $houseNumber)
                ->first();

            if (
                $house
                && ($house->status !== 'open' || $house->current_players >= $house->max_players)
            ) {
                throw new RuntimeException(
                    'This color is already taken by another player. Choose the other color.'
                );
            }
        }
    }

    protected function findJoinableLobby(int $houseNumber, float $entryFee, int $userId): ?Game
    {
        $candidates = Game::query()
            ->where('is_duel', true)
            ->whereEntryFee($entryFee)
            ->whereIn('status', GameLobbyService::OPEN_STATUSES)
            ->where('players_joined', 1)
            ->where('join_deadline_at', '>', now())
            ->orderBy('created_at')
            ->lockForUpdate()
            ->get();

        foreach ($candidates as $game) {
            if (GamePlayer::where('game_id', $game->id)->where('user_id', $userId)->exists()) {
                continue;
            }

            $house = GameHouse::query()
                ->where('game_id', $game->id)
                ->where('stage', 1)
                ->where('house_number', $houseNumber)
                ->first();

            if (! $house || $house->status !== 'open' || $house->current_players >= $house->max_players) {
                continue;
            }

            return $game;
        }

        return null;
    }
}
