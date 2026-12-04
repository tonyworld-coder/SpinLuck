<?php

namespace App\Services;

use App\Models\Game;
use App\Models\GamePlayer;
use App\Models\User;

class MultiSeatLobbyService
{
    public const MAX_SEATS_PER_PLAYER = 2;

    public const MIN_MAX_PLAYERS = 10;

    public function supports(Game $game): bool
    {
        if ($game->is_duel) {
            return false;
        }

        return (int) $game->max_players >= self::MIN_MAX_PLAYERS;
    }

    public function seatCount(Game $game, User $user): int
    {
        return GamePlayer::query()
            ->where('game_id', $game->id)
            ->where('user_id', $user->id)
            ->count();
    }

    /**
     * @return int[] Stage-1 house numbers (1–10) this user already holds.
     */
    public function stageOneHouseNumbers(Game $game, User $user): array
    {
        return GamePlayer::query()
            ->where('game_id', $game->id)
            ->where('user_id', $user->id)
            ->get()
            ->map(fn (GamePlayer $player) => (int) (($player->house_choices['1'] ?? $player->house_choices[1] ?? 0)))
            ->filter(fn (int $n) => $n >= 1)
            ->values()
            ->all();
    }

    public function canAddSeat(Game $game, User $user): bool
    {
        if (! $this->supports($game)) {
            return false;
        }

        return $this->seatCount($game, $user) < self::MAX_SEATS_PER_PLAYER;
    }

    public function assertStageOneHouseAvailable(Game $game, User $user, int $houseNumber): void
    {
        $held = $this->stageOneHouseNumbers($game, $user);

        if (in_array($houseNumber, $held, true)) {
            throw new \RuntimeException('You already have a seat on this color.');
        }
    }

    /**
     * @return array{enabled: bool, max: int, count: int, stage1_houses: int[]}
     */
    public function metaFor(Game $game, ?User $user): array
    {
        $count = $user ? $this->seatCount($game, $user) : 0;

        return [
            'enabled' => $this->supports($game),
            'max' => self::MAX_SEATS_PER_PLAYER,
            'count' => $count,
            'stage1_houses' => $user ? $this->stageOneHouseNumbers($game, $user) : [],
        ];
    }
}
