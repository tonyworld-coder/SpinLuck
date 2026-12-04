<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GamePlanStage extends Model
{
    protected $fillable = [
        'game_plan_id',
        'stage',
        'houses',
        'survivors',
        'players_per_house',
    ];

    public function plan()
    {
        return $this->belongsTo(GamePlan::class, 'game_plan_id');
    }
}
