<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GamePlan extends Model
{
    protected $fillable = [
        'is_duel',
        'max_players',
        'stages',
        'houses',
        'winner_count',
        'runner_up_count',
        'winner_percentage',
        'runner_percentage',
        'platform_percentage',
        'countdown_seconds',
    ];

    protected $casts = [
        'is_duel' => 'boolean',
    ];

    public function stageConfigs()
    {
        return $this->hasMany(GamePlanStage::class)->orderBy('stage');
    }

    public function stageCount(): int
    {
        return (int) $this->getAttributes()['stages'];
    }

    public function houseCount(): int
    {
        return (int) $this->getAttributes()['houses'];
    }
}
