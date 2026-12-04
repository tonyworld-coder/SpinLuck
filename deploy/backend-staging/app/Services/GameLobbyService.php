<?php

namespace App\Services;

use App\Models\Game;
use App\Models\GameHouse;
use App\Models\GamePlan;
use App\Services\GameEngine\DuelMode;
use Carbon\Carbon;

class GameLobbyService
{
    public const OPEN_STATUSES = ['waiting', 'lobby_open', 'countdown'];

    public const ACTIVE_LOBBY_STATUSES = ['lobby_open', 'countdown', 'starting', 'running'];

    public function joinWindowSecondsForPlan(GamePlan $plan): int
    {
        $windows = config('game.join_windows', []);
        $maxPlayers = (int) $plan->max_players;

        if (isset($windows[$maxPlayers])) {
            return (int) $windows[$maxPlayers];
        }

        $keys = array_keys($windows);
        sort($keys);

        foreach (array_reverse($keys) as $key) {
            if ($maxPlayers >= $key) {
                return (int) $windows[$key];
            }
        }

        return (int) config('game.join_windows.1000', 86400);
    }

    public function requiresScheduledDraw(GamePlan $plan): bool
    {
        return (int) $plan->max_players >= (int) config('game.scheduled_draw_required_from', 10000);
    }

    public function scheduledDrawMinimumDays(GamePlan $plan): int
    {
        $minimums = config('game.scheduled_draw_minimum_days', []);
        $maxPlayers = (int) $plan->max_players;

        if (isset($minimums[$maxPlayers])) {
            return (int) $minimums[$maxPlayers];
        }

        $keys = array_keys($minimums);
        sort($keys);

        foreach (array_reverse($keys) as $key) {
            if ($maxPlayers >= $key) {
                return (int) $minimums[$key];
            }
        }

        return (int) ($minimums[10000] ?? 14);
    }

    public function scheduledDrawRecommendedRange(GamePlan $plan): array
    {
        $ranges = config('game.scheduled_draw_recommended_days', []);
        $maxPlayers = (int) $plan->max_players;

        if (isset($ranges[$maxPlayers])) {
            return $ranges[$maxPlayers];
        }

        $keys = array_keys($ranges);
        sort($keys);

        foreach (array_reverse($keys) as $key) {
            if ($maxPlayers >= $key) {
                return $ranges[$key];
            }
        }

        $minDays = $this->scheduledDrawMinimumDays($plan);

        return ['min' => $minDays, 'max' => $minDays + 7];
    }

    public function earliestScheduledDrawAt(GamePlan $plan): Carbon
    {
        return now()->addDays($this->scheduledDrawMinimumDays($plan));
    }

    public function validateScheduledDraw(GamePlan $plan, Carbon $scheduledDrawAt): ?string
    {
        if (! $this->requiresScheduledDraw($plan)) {
            return null;
        }

        $minimumAt = $this->earliestScheduledDrawAt($plan);

        if ($scheduledDrawAt->lt($minimumAt)) {
            $days = $this->scheduledDrawMinimumDays($plan);
            $range = $this->scheduledDrawRecommendedRange($plan);

            return "Scheduled draw must be at least {$days} days from now. Recommended: {$range['min']}–{$range['max']} days for this plan size.";
        }

        return null;
    }

    public function resolveJoinDeadline(GamePlan $plan, ?Carbon $scheduledDrawAt = null): Carbon
    {
        if ($scheduledDrawAt) {
            return $scheduledDrawAt->copy();
        }

        return now()->addSeconds($this->joinWindowSecondsForPlan($plan));
    }

    public function isStageOneFull(Game $game): bool
    {
        $houses = GameHouse::query()
            ->where('game_id', $game->id)
            ->where('stage', 1)
            ->get();

        if ($houses->isEmpty()) {
            return false;
        }

        foreach ($houses as $house) {
            if ($house->status !== 'closed') {
                return false;
            }

            if ((int) $house->current_players < (int) $house->max_players) {
                return false;
            }
        }

        return true;
    }

    public function isLobbyFull(Game $game): bool
    {
        if ((int) $game->players_joined < (int) $game->max_players) {
            return false;
        }

        if (DuelMode::isDuel($game)) {
            return true;
        }

        return $this->isStageOneFull($game);
    }

    public function canStartGame(Game $game): bool
    {
        if (config('game.allow_partial_start')) {
            $minPlayers = (int) config('game.min_players', 2);

            return $game->players()->count() >= $minPlayers;
        }

        return $this->isLobbyFull($game);
    }

    public function isJoinWindowOpen(Game $game): bool
    {
        if (! in_array($game->status, self::OPEN_STATUSES, true)) {
            return false;
        }

        if ($this->isLobbyFull($game)) {
            return false;
        }

        if ($game->join_deadline_at && now()->gte($game->join_deadline_at)) {
            return false;
        }

        return true;
    }

    public function joinDeadlinePassed(Game $game): bool
    {
        return $game->join_deadline_at && now()->gte($game->join_deadline_at);
    }

    public function preStartSeconds(Game $game): int
    {
        if (DuelMode::isDuel($game)) {
            return (int) ($game->pre_start_seconds ?? config('game.duel_pre_start_seconds', 20));
        }

        return (int) ($game->pre_start_seconds ?? config('game.pre_start_seconds', 45));
    }

    public function shouldCancelUnfilled(Game $game): bool
    {
        if (! in_array($game->status, ['lobby_open', 'countdown'], true)) {
            return false;
        }

        if ($this->isLobbyFull($game)) {
            return false;
        }

        return $this->joinDeadlinePassed($game);
    }

    public function isReadyToRunEngine(Game $game): bool
    {
        if ($game->status !== 'starting') {
            return false;
        }

        if (! $game->starts_at) {
            return false;
        }

        return now()->gte($game->starts_at);
    }
}
