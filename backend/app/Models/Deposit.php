<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Deposit extends Model
{
    protected $fillable = [
        'user_id',
        'amount',
        'provider_fee',
        'charge_amount',
        'provider_fee_actual',
        'reference',
        'provider_order_ref',
        'status',
        'expires_at',
        'failure_reason',
        'gateway',
        'palmpay_method',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
