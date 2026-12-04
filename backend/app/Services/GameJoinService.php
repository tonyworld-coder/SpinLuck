<?php

namespace App\Services;

use App\Models\Game;
use App\Models\GameEntry;
use App\Models\GameHouse;
use App\Models\GameJourney;
use App\Models\GamePlayer;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class GameJoinService
{
    public function __construct(
        protected GameService $gameService,
        protected GameLobbyService $lobby,
        protected LobbyFinalizationService $lobbyFinalization,
        protected GameNotificationService $notifications,
        protected MultiSeatLobbyService $multiSeat,
    ) {}

    /**
     * @param  array<int|string, int>  $houseChoices
     * @return array{game: Game, message: string}
     */
    public function join(User $user, Game $game, array $houseChoices): array
    {
        $check = $this->gameService->canJoin($game, $user);

        if (! $check['success']) {
            throw new RuntimeException($check['message']);
        }

        $choicesCheck = $this->gameService->validateHouseChoices($game, $houseChoices);

        if (! $choicesCheck['success']) {
            throw new RuntimeException($choicesCheck['message']);
        }

        $house = $this->gameService->findHouseForStage($game, 1, $houseChoices);

        if (! $house) {
            throw new RuntimeException('Invalid house selected for stage 1.');
        }

        if ($house->status !== 'open') {
            throw new RuntimeException('This color is already taken.');
        }

        if ($house->current_players >= $house->max_players) {
            throw new RuntimeException('This color is already taken.');
        }

        $stageOneNumber = (int) $this->gameService->houseChoiceForStage($houseChoices, 1);
        $this->multiSeat->assertStageOneHouseAvailable($game, $user, $stageOneNumber);

        $normalizedChoices = [];

        for ($s = 1; $s <= (int) $game->stages; $s++) {
            $normalizedChoices[(string) $s] = $this->gameService->houseChoiceForStage(
                $houseChoices,
                $s
            );
        }

        DB::transaction(function () use ($user, $game, $house, $normalizedChoices) {
            $pathLabel = HouseColorService::formatChoicesPath($normalizedChoices);

            WalletService::debit(
                $user->id,
                (float) $game->entry_fee,
                'game_entry',
                'Game entry: "'.$game->title.'"'.($pathLabel !== '' ? ' — '.$pathLabel : '')
            );

            $gameEntry = GameEntry::create([
                'game_id' => $game->id,
                'user_id' => $user->id,
                'stake_amount' => $game->entry_fee,
                'status' => 'active',
                'current_stage' => 1,
            ]);

            GamePlayer::create([
                'game_id' => $game->id,
                'user_id' => $user->id,
                'game_entry_id' => $gameEntry->id,
                'house_choices' => $normalizedChoices,
                'current_house_id' => $house->id,
                'current_stage' => 1,
                'result' => 'playing',
            ]);

            GameJourney::create([
                'game_entry_id' => $gameEntry->id,
                'stage' => 1,
                'game_house_id' => $house->id,
            ]);

            $house->increment('current_players');
            $house->refresh();

            if ($house->current_players >= $house->max_players) {
                $house->update(['status' => 'closed']);
            }

            $game->increment('players_joined');
        });

        $game->refresh();
        $this->notifications->joined($user, $game, $normalizedChoices);

        if ($this->lobby->isLobbyFull($game)) {
            $this->lobbyFinalization->markLobbyFull($game);
            $this->lobbyFinalization->processGame($game->fresh(), syncStart: false);
        }

        $freshGame = $game->fresh()->load('houseSlots');
        $pathLabel = HouseColorService::formatChoicesPath($normalizedChoices, $freshGame);

        $seatMeta = $this->multiSeat->metaFor($freshGame, $user);

        return [
            'game' => $game->fresh()->load('houseSlots'),
            'message' => $pathLabel !== ''
                ? "Staked on {$pathLabel}."
                : 'Successfully joined the game.',
            'multi_seat' => $seatMeta,
            'my_players' => GamePlayer::query()
                ->where('game_id', $game->id)
                ->where('user_id', $user->id)
                ->get(),
        ];
    }
}
