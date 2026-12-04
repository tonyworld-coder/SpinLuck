<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GameJourney extends Model
{
    protected $fillable = [

        'game_entry_id',

        'stage',

        'game_house_id',

    ];

    public function gameEntry()
    {
        return $this->belongsTo(GameEntry::class);
    }

    public function house()
    {
        return $this->belongsTo(GameHouse::class, 'game_house_id');
    }
}
