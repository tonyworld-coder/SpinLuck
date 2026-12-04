<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShopOrder extends Model
{
    protected $fillable = [
        'shop_product_id',
        'user_id',
        'customer_name',
        'customer_email',
        'customer_phone',
        'quantity',
        'amount',
        'reference',
        'status',
        'paid_at',
    ];

    protected $casts = [
        'amount' => 'float',
        'quantity' => 'integer',
        'paid_at' => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(ShopProduct::class, 'shop_product_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
