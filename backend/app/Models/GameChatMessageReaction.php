<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GameChatMessageReaction extends Model
{
    protected $fillable = [
        'game_chat_message_id',
        'user_id',
        'emoji',
    ];

    public function message()
    {
        return $this->belongsTo(GameChatMessage::class, 'game_chat_message_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
