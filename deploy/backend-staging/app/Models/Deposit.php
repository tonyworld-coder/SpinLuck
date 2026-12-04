<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Deposit extends Model
{
    protected $fillable = [
        'user_id',
        'amount',
        'reference',
        'status',
        'gateway'
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
