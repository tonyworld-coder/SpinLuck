<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GameHouse extends Model
{
    protected $fillable = [

        'game_id',

        'stage',

        'house_number',

        'house_name',

        'color',

        'max_players',

        'current_players',

        'status',

    ];

    public function game()
    {
        return $this->belongsTo(Game::class);
    }

    public function players()
    {
        return $this->hasMany(GamePlayer::class, 'current_house_id');
    }

    public function journeys()
    {
        return $this->hasMany(GameJourney::class, 'game_house_id');
    }
}
