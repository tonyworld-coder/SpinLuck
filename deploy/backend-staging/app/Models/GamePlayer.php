<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GamePlayer extends Model
{
    protected $fillable = [

        'game_id',

        'user_id',

        'game_entry_id',

        'house_choices',

        'current_house_id',

        'current_stage',

        'result',

        'payout_amount',

        'celebration_dismissed_at',

    ];

    protected $casts = [

        'house_choices' => 'array',

        'payout_amount' => 'decimal:2',

        'celebration_dismissed_at' => 'datetime',

    ];

    public function game()
    {
        return $this->belongsTo(Game::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function gameEntry()
    {
        return $this->belongsTo(GameEntry::class, 'game_entry_id');
    }

    public function currentHouse()
    {
        return $this->belongsTo(GameHouse::class, 'current_house_id');
    }
}
