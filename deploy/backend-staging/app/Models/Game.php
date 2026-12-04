<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Game extends Model
{
    protected $fillable = [
        'game_plan_id',
        'is_duel',
        'title',
        'entry_fee',
        'max_players',
        'players_joined',
        'stages',
        'current_stage',
        'houses',
        'winner_count',
        'runner_up_count',
        'winner_percentage',
        'runner_percentage',
        'platform_percentage',
        'countdown_seconds',
        'countdown_started_at',
        'join_deadline_at',
        'lobby_filled_at',
        'scheduled_draw_at',
        'pre_start_seconds',
        'status',
        'cancellation_reason',
        'starts_at',
        'ended_at',
    ];

    protected $casts = [
        'is_duel' => 'boolean',
        'starts_at' => 'datetime',
        'ended_at' => 'datetime',
        'countdown_started_at' => 'datetime',
        'join_deadline_at' => 'datetime',
        'lobby_filled_at' => 'datetime',
        'scheduled_draw_at' => 'datetime',
    ];

    public function isLobbyOpen(): bool
    {
        return in_array($this->status, ['waiting', 'lobby_open', 'countdown'], true);
    }

    public function isStarting(): bool
    {
        return $this->status === 'starting';
    }

    public function players()
    {
        return $this->hasMany(GamePlayer::class);
    }

    public function houseSlots()
    {
        return $this->hasMany(GameHouse::class);
    }

    public function rounds()
    {
        return $this->hasMany(GameRound::class);
    }

    public function entries()
    {
        return $this->hasMany(GameEntry::class);
    }

    public function plan()
    {
        return $this->belongsTo(GamePlan::class, 'game_plan_id');
    }

    public function housesForStage(int $stage)
    {
        return $this->houseSlots()->where('stage', $stage)->orderBy('house_number');
    }

    public function isFull(): bool
    {
        return $this->players_joined >= $this->max_players;
    }

    public function totalPool(): float
    {
        return (float) $this->players_joined * (float) $this->entry_fee;
    }

    public function scopeWhereEntryFee(Builder $query, float $entryFee): Builder
    {
        $normalized = round($entryFee, 2);

        return $query->whereRaw('ROUND(entry_fee, 2) = ?', [$normalized]);
    }
}
