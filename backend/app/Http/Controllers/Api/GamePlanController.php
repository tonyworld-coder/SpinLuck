<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GamePlan;

class GamePlanController extends Controller
{
    public function index()
    {
        return GamePlan::with('stageConfigs')
            ->where('is_duel', false)
            ->orderBy('max_players')
            ->get();
    }

    public function show(GamePlan $gamePlan)
    {
        return $gamePlan->load('stageConfigs');
    }
}
