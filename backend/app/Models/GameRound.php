<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GameRound extends Model
{
    protected $fillable = [

        'game_id',

        'stage',

        'game_house_id',

        'spin_pool_house_ids',

        'players_before',

        'players_after',

        'spun_at',

    ];

    protected $casts = [

        'spun_at' => 'datetime',

        'spin_pool_house_ids' => 'array',

    ];

    public function game()
    {
        return $this->belongsTo(Game::class);
    }

    public function house()
    {
        return $this->belongsTo(GameHouse::class, 'game_house_id');
    }
}
