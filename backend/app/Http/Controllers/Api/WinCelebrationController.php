<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GamePlayer;
use App\Models\Transaction;
use App\Services\HouseColorService;
use Illuminate\Http\Request;

class WinCelebrationController extends Controller
{
    private const RECENT_DAYS = 30;

    public function index(Request $request)
    {
        $user = $request->user();
        $since = now()->subDays(self::RECENT_DAYS);

        $rows = GamePlayer::query()
            ->where('game_players.user_id', $user->id)
            ->whereIn('game_players.result', ['winner', 'runner_up', 'eliminated'])
            ->join('games', 'games.id', '=', 'game_players.game_id')
            ->where('games.status', 'completed')
            ->where('games.ended_at', '>=', $since)
            ->orderByDesc('games.ended_at')
            ->select('game_players.*')
            ->with([
                'game:id,title,entry_fee,max_players,stages,winner_count,runner_up_count,ended_at,is_duel',
                'game.houseSlots' => fn ($q) => $q->where('stage', 1)->orderBy('house_number'),
                'game.rounds' => fn ($q) => $q->where('stage', 1)->orderByDesc('id')->with('house:id,house_number,house_name,color'),
            ])
            ->limit(40)
            ->get();

        $pending = [];
        $shareable = [];

        foreach ($rows as $player) {
            $item = $this->serializeCelebration($player);

            if ($player->celebration_dismissed_at !== null) {
                if (in_array($player->result, ['winner', 'runner_up'], true) && $item['amount'] > 0) {
                    $shareable[] = $item;
                }

                continue;
            }

            $pending[] = $item;
        }

        usort($pending, fn ($a, $b) => strcmp((string) ($b['ended_at'] ?? ''), (string) ($a['ended_at'] ?? '')));

        return response()->json([
            'pending' => $pending,
            'shareable' => array_slice($shareable, 0, 10),
        ]);
    }

    public function dismiss(Request $request, GamePlayer $gamePlayer)
    {
        if ((int) $gamePlayer->user_id !== (int) $request->user()->id) {
            abort(403);
        }

        if (! in_array($gamePlayer->result, ['winner', 'runner_up', 'eliminated'], true)) {
            return response()->json(['message' => 'No result to acknowledge.'], 422);
        }

        if ($gamePlayer->celebration_dismissed_at === null) {
            $gamePlayer->update(['celebration_dismissed_at' => now()]);
        }

        return response()->json(['ok' => true]);
    }

    private function serializeCelebration(GamePlayer $player): array
    {
        $game = $player->game;
        $round = $game?->rounds
            ?->first(fn ($row) => $row->house_id !== null)
            ?? $game?->rounds?->first();
        $winningHouseNumber = $round?->house?->house_number;
        $duelColors = null;
        $winningDuelColor = null;

        if ($game?->is_duel) {
            $slots = $game->houseSlots
                ?->where('stage', 1)
                ->sortBy('house_number')
                ->values();

            $duelColors = $slots
                ?->map(fn ($slot) => HouseColorService::duelSlotForApi($slot))
                ->all();

            if ($winningHouseNumber !== null && $slots) {
                $winSlot = $slots->firstWhere(
                    'house_number',
                    (int) $winningHouseNumber,
                );

                if ($winSlot) {
                    $winningDuelColor = HouseColorService::duelSlotForApi($winSlot);
                } elseif ($round?->house) {
                    $winningDuelColor = HouseColorService::duelSlotForApi($round->house);
                }
            }
        }

        return [
            'id' => $player->id,
            'game_id' => $player->game_id,
            'round_id' => $round?->id,
            'game_title' => $game?->title,
            'entry_fee' => $game?->entry_fee,
            'max_players' => $game?->max_players,
            'stages' => $game?->stages,
            'winner_count' => $game?->winner_count,
            'runner_up_count' => $game?->runner_up_count,
            'ended_at' => $game?->ended_at,
            'result' => $player->result,
            'amount' => $this->resolvePayoutAmount($player),
            'house_choices' => $player->house_choices,
            'draw_winning_house_number' => $winningHouseNumber !== null ? (int) $winningHouseNumber : null,
            'is_duel' => (bool) ($game?->is_duel ?? false),
            'duel_colors' => $duelColors,
            'winning_duel_color' => $winningDuelColor,
        ];
    }

    private function resolvePayoutAmount(GamePlayer $player): float
    {
        if ($player->payout_amount !== null && (float) $player->payout_amount > 0) {
            return (float) $player->payout_amount;
        }

        $game = $player->game;
        if (! $game?->title) {
            return 0.0;
        }

        $types = $player->result === 'winner' ? ['winning'] : ['runner_up'];
        $escapedTitle = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $game->title);

        $transaction = Transaction::query()
            ->where('user_id', $player->user_id)
            ->whereIn('type', $types)
            ->where('status', 'success')
            ->where('description', 'like', '%"' . $escapedTitle . '"%')
            ->orderByDesc('id')
            ->first();

        return $transaction ? (float) $transaction->amount : 0.0;
    }
}
