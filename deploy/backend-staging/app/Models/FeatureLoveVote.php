<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FeatureLoveVote extends Model
{
    public const ALLOWED_KEYS = [
        'mega_1m',
        'stake_scales',
        'play_community',
    ];

    protected $fillable = [
        'user_id',
        'feature_key',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
