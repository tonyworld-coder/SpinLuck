<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GameEntry extends Model
{
    protected $fillable = [

        'game_id',

        'user_id',

        'stake_amount',

        'status',

        'current_stage'

    ];

    public function game()
    {
        return $this->belongsTo(Game::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function journeys()
    {
        return $this->hasMany(GameJourney::class);
    }

    public function player()
    {
        return $this->hasOne(
            GamePlayer::class,
            'user_id',
            'user_id'
        )->where('game_id', $this->game_id);
    }
}
