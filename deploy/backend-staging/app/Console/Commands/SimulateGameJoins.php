<?php

namespace App\Console\Commands;

use App\Models\Game;
use App\Models\GameEntry;
use App\Models\GameHouse;
use App\Models\GameJourney;
use App\Models\GamePlayer;
use App\Models\User;
use App\Models\Wallet;
use App\Services\GameLobbyService;
use App\Services\GameService;
use App\Services\HouseColorService;
use App\Services\LobbyFinalizationService;
use App\Services\WalletService;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class SimulateGameJoins extends Command
{
    protected $signature = 'games:simulate-joins {gameId} {count=1}';

    protected $description = 'Fill a game lobby with simulated players (local/staging only)';

    /** @var array<int, User> */
    private array $simUserCache = [];

    public function handle(
        GameLobbyService $lobby,
        GameService $gameService,
        LobbyFinalizationService $finalization
    ): int {
        if (! in_array(app()->environment(), ['local', 'staging'], true)) {
            $this->error('This command is only available in local or staging environments.');

            return self::FAILURE;
        }

        $game = Game::with('houseSlots')->find($this->argument('gameId'));

        if (! $game) {
            $this->error('Game not found.');

            return self::FAILURE;
        }

        if (! $lobby->isJoinWindowOpen($game) && ! $lobby->isLobbyFull($game)) {
            $this->error('Game is not open for joining.');

            return self::FAILURE;
        }

        $target = min((int) $this->argument('count'), (int) $game->max_players - (int) $game->players_joined);

        if ($target < 1) {
            $this->warn('Nothing to simulate — game is already full or count is zero.');

            return self::SUCCESS;
        }

        $startIndex = (int) $game->players_joined;

        if ($target >= 100) {
            $joined = $this->bulkSimulate($game, $startIndex, $target, $lobby, $finalization);
        } else {
            $joined = $this->sequentialSimulate($game, $startIndex, $target, $lobby, $finalization, $gameService);
        }

        $this->info("Simulated {$joined} join(s). players_joined={$game->fresh()->players_joined}/{$game->max_players}");

        return self::SUCCESS;
    }

    private function sequentialSimulate(
        Game $game,
        int $startIndex,
        int $target,
        GameLobbyService $lobby,
        LobbyFinalizationService $finalization,
        GameService $gameService
    ): int {
        $stageCount = (int) $game->stages;
        $joined = 0;
        $fee = (float) $game->entry_fee;

        for ($j = 0; $j < $target; $j++) {
            if (! $lobby->isJoinWindowOpen($game->fresh())) {
                break;
            }

            $playerIndex = $startIndex + $j;
            $user = $this->resolveSimUser($playerIndex);
            $wallet = WalletService::getOrCreate($user->id);
            if ($wallet->availableBalance() < $fee) {
                WalletService::credit($user->id, $fee, 'deposit', 'Simulated balance for staging');
            }

            $houseChoices = $this->houseChoicesForPlayer($game, $playerIndex);

            $check = $gameService->canJoin($game->fresh(), $user);

            if (! $check['success']) {
                $this->warn($check['message']);

                continue;
            }

            $house = $this->findOpenStageOneHouse($game->fresh(), $houseChoices);

            if (! $house) {
                $this->warn('No open stage-1 house available.');

                break;
            }

            DB::transaction(function () use ($user, $game, $house, $houseChoices, $fee) {
                $game = Game::lockForUpdate()->find($game->id);
                $house = GameHouse::lockForUpdate()->find($house->id);

                if ($house->status !== 'open' || $house->current_players >= $house->max_players) {
                    return;
                }

                $this->simEntryDebit($user->id, $fee);

                GamePlayer::create([
                    'game_id' => $game->id,
                    'user_id' => $user->id,
                    'house_choices' => $houseChoices,
                    'current_house_id' => $house->id,
                    'current_stage' => 1,
                    'result' => 'playing',
                ]);

                $entry = GameEntry::create([
                    'game_id' => $game->id,
                    'user_id' => $user->id,
                    'stake_amount' => $game->entry_fee,
                    'status' => 'active',
                    'current_stage' => 1,
                ]);

                GameJourney::create([
                    'game_entry_id' => $entry->id,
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
            $joined++;

            if ($lobby->isLobbyFull($game)) {
                $finalization->markLobbyFull($game);
                $finalization->processGame($game->fresh(), syncStart: false);

                break;
            }
        }

        return $joined;
    }

    private function bulkSimulate(
        Game $game,
        int $startIndex,
        int $target,
        GameLobbyService $lobby,
        LobbyFinalizationService $finalization
    ): int {
        $stageCount = (int) $game->stages;
        $fee = (float) $game->entry_fee;
        $chunkSize = 500;
        $joined = 0;

        for ($offset = 0; $offset < $target; $offset += $chunkSize) {
            $game->refresh();

            if (! $lobby->isJoinWindowOpen($game)) {
                break;
            }

            $chunk = min($chunkSize, $target - $offset);
            $chunkJoined = 0;
            $pending = [];

            for ($k = 0; $k < $chunk; $k++) {
                $playerIndex = $startIndex + $offset + $k;
                $user = $this->resolveSimUser($playerIndex);

                if (GamePlayer::where('game_id', $game->id)->where('user_id', $user->id)->exists()) {
                    continue;
                }

                $pending[] = [
                    'user' => $user,
                    'playerIndex' => $playerIndex,
                ];
            }

            DB::transaction(function () use ($game, $fee, $pending, &$chunkJoined) {
                $game = Game::lockForUpdate()->find($game->id);

                /** @var Collection<int, GameHouse> $houses */
                $houses = GameHouse::where('game_id', $game->id)
                    ->where('stage', 1)
                    ->lockForUpdate()
                    ->orderBy('house_number')
                    ->get()
                    ->keyBy('house_number');

                foreach ($pending as $item) {
                    $user = $item['user'];
                    $playerIndex = $item['playerIndex'];
                    $houseChoices = $this->houseChoicesForPlayer($game, $playerIndex);
                    $house = $this->pickStageOneHouse($houses, (int) ($houseChoices['1'] ?? 1));

                    if (! $house) {
                        break;
                    }

                    $this->simEntryDebit($user->id, $fee);

                    GamePlayer::create([
                        'game_id' => $game->id,
                        'user_id' => $user->id,
                        'house_choices' => $houseChoices,
                        'current_house_id' => $house->id,
                        'current_stage' => 1,
                        'result' => 'playing',
                    ]);

                    $entry = GameEntry::create([
                        'game_id' => $game->id,
                        'user_id' => $user->id,
                        'stake_amount' => $game->entry_fee,
                        'status' => 'active',
                        'current_stage' => 1,
                    ]);

                    GameJourney::create([
                        'game_entry_id' => $entry->id,
                        'stage' => 1,
                        'game_house_id' => $house->id,
                    ]);

                    $house->increment('current_players');

                    if ($house->current_players >= $house->max_players) {
                        $house->update(['status' => 'closed']);
                    }

                    $chunkJoined++;
                }

                if ($chunkJoined > 0) {
                    $game->increment('players_joined', $chunkJoined);
                }
            });

            $joined += $chunkJoined;
            $this->output->write('.');

            $game->refresh();

            if ($lobby->isLobbyFull($game)) {
                $finalization->markLobbyFull($game);
                $finalization->processGame($game->fresh(), syncStart: false);

                break;
            }

            if ($chunkJoined === 0) {
                break;
            }
        }

        $this->newLine();

        return $joined;
    }

    /** @param  Collection<int, GameHouse>  $houses */
    private function pickStageOneHouse(Collection $houses, int $preferred): ?GameHouse
    {
        $house = $houses->get($preferred);

        if ($house && $house->status === 'open' && $house->current_players < $house->max_players) {
            return $house;
        }

        foreach ($houses as $candidate) {
            if ($candidate->status === 'open' && $candidate->current_players < $candidate->max_players) {
                return $candidate;
            }
        }

        return null;
    }

    private function houseChoicesForPlayer(Game $game, int $playerIndex): array
    {
        $stageCount = (int) $game->stages;
        $houseCount = (int) $game->houses;
        $choices = [];

        for ($s = 1; $s <= $stageCount; $s++) {
            $choices[(string) $s] = ($playerIndex + $s) % $houseCount + 1;
        }

        return $choices;
    }

    /** Wallet debit for sim joins; caller must already be inside a DB transaction. */
    private function simEntryDebit(int $userId, float $fee): void
    {
        $wallet = Wallet::firstOrCreate(
            ['user_id' => $userId],
            ['balance' => 0, 'locked_balance' => 0]
        );
        $wallet = Wallet::where('user_id', $userId)->lockForUpdate()->firstOrFail();

        if ($wallet->availableBalance() < $fee) {
            $wallet->increment('balance', $fee);
        }

        $wallet->decrement('balance', $fee);
    }

    private function resolveSimUser(int $index): User
    {
        if (isset($this->simUserCache[$index])) {
            return $this->simUserCache[$index];
        }

        $email = 'simplayer' . ($index + 1) . '@spinluck.test';

        $existing = User::where('email', $email)->first();

        if ($existing) {
            if (! $existing->email_verified_at) {
                $existing->forceFill(['email_verified_at' => now()])->save();
            }

            return $this->simUserCache[$index] = $existing;
        }

        try {
            return $this->simUserCache[$index] = User::create([
                'email' => $email,
                'name' => 'Sim Player ' . ($index + 1),
                'username' => 'sim' . ($index + 1) . '_' . Str::lower(Str::random(4)),
                'phone' => '0809' . str_pad((string) ($index + 1), 7, '0', STR_PAD_LEFT),
                'password' => Hash::make('password'),
                'role' => 'player',
                'email_verified_at' => now(),
            ]);
        } catch (QueryException $e) {
            if (! str_contains($e->getMessage(), 'Duplicate entry')) {
                throw $e;
            }

            $existing = User::where('email', $email)->first();

            if (! $existing) {
                throw $e;
            }

            return $this->simUserCache[$index] = $existing;
        }
    }

    private function findOpenStageOneHouse(Game $game, array $houseChoices): ?GameHouse
    {
        $preferred = (int) ($houseChoices['1'] ?? 1);

        $house = GameHouse::where('game_id', $game->id)
            ->where('stage', 1)
            ->where('house_number', $preferred)
            ->where('status', 'open')
            ->first();

        if ($house) {
            return $house;
        }

        return GameHouse::where('game_id', $game->id)
            ->where('stage', 1)
            ->where('status', 'open')
            ->orderBy('house_number')
            ->first();
    }
}
