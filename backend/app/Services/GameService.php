<?php



namespace App\Services;



use App\Models\Game;

use App\Models\GameHouse;

use App\Models\GamePlayer;

use App\Models\Wallet;



class GameService

{

    public function __construct(

        protected GameLobbyService $lobby

    ) {}



    public function canJoin(Game $game, $user): array

    {

        if ($user->is_suspended ?? false) {
            return [
                'success' => false,
                'message' => 'Your account is suspended and cannot join games.',
            ];
        }

        if (! $this->lobby->isJoinWindowOpen($game)) {

            if (in_array($game->status, ['starting', 'running', 'completed', 'cancelled'], true)) {

                return [

                    'success' => false,

                    'message' => 'This game is no longer accepting players.',

                ];

            }



            if ($this->lobby->isLobbyFull($game)) {

                return [

                    'success' => false,

                    'message' => 'This game is already full.',

                ];

            }



            if ($this->lobby->joinDeadlinePassed($game)) {

                return [

                    'success' => false,

                    'message' => 'The join window for this game has closed.',

                ];

            }



            return [

                'success' => false,

                'message' => 'This game is not open for joining.',

            ];

        }



        if ($game->players_joined >= $game->max_players) {

            return [

                'success' => false,

                'message' => 'Game is already full.',

            ];

        }



        $multiSeat = app(MultiSeatLobbyService::class);
        $existingSeats = GamePlayer::where('game_id', $game->id)
            ->where('user_id', $user->id)
            ->count();

        if ($existingSeats > 0) {
            if ($multiSeat->supports($game) && $existingSeats < MultiSeatLobbyService::MAX_SEATS_PER_PLAYER) {
                // Allow adding another seat (different color, one seat per house).
            } else {
                return [
                    'success' => false,
                    'message' => $multiSeat->supports($game) && $existingSeats >= MultiSeatLobbyService::MAX_SEATS_PER_PLAYER
                        ? 'You already hold the maximum of '.MultiSeatLobbyService::MAX_SEATS_PER_PLAYER.' colors in this game.'
                        : 'You have already joined this game.',
                ];
            }
        }



        $wallet = Wallet::where('user_id', $user->id)->first();



        if (! $wallet || $wallet->availableBalance() < $game->entry_fee) {

            return [

                'success' => false,

                'message' => 'Insufficient wallet balance.',

            ];

        }



        return ['success' => true];

    }



    public function houseChoiceForStage(array $houseChoices, int $stage): int

    {

        return (int) (

            $houseChoices[(string) $stage]

            ?? $houseChoices[$stage]

            ?? 0

        );

    }



    public function validateHouseChoices(Game $game, array $houseChoices): array

    {

        $stageCount = (int) $game->stages;

        $houseCount = (int) $game->houses;



        if (count($houseChoices) !== $stageCount) {

            return [

                'success' => false,

                'message' => "Please select a color for all {$stageCount} stage(s).",

            ];

        }



        for ($stage = 1; $stage <= $stageCount; $stage++) {

            $houseNumber = $this->houseChoiceForStage($houseChoices, $stage);



            if ($houseNumber < 1 || $houseNumber > $houseCount) {

                return [

                    'success' => false,

                    'message' => "Invalid house selection for stage {$stage}.",

                ];

            }



            $exists = GameHouse::where('game_id', $game->id)

                ->where('stage', $stage)

                ->where('house_number', $houseNumber)

                ->exists();



            if (! $exists) {

                return [

                    'success' => false,

                    'message' => "House not available for stage {$stage}. Please recreate the game or pick another color.",

                ];

            }

        }



        return ['success' => true];

    }



    public function findHouseForStage(Game $game, int $stage, array $houseChoices): ?GameHouse

    {

        $houseNumber = $this->houseChoiceForStage($houseChoices, $stage);



        return GameHouse::where('game_id', $game->id)

            ->where('stage', $stage)

            ->where('house_number', $houseNumber)

            ->first();

    }

}


