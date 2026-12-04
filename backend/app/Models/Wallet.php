<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Wallet extends Model
{
    protected $fillable = [
        'user_id',
        'balance',
        'locked_balance',
    ];

    protected $casts = [
        'balance' => 'decimal:2',
        'locked_balance' => 'decimal:2',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function availableBalance(): float
    {
        return (float) $this->balance - (float) $this->locked_balance;
    }

    /** Sum of wallet balances for all player accounts (admin treasury view). */
    public static function sumPlayerBalances(): float
    {
        return (float) static::query()
            ->join('users', 'users.id', '=', 'wallets.user_id')
            ->where('users.role', 'user')
            ->sum('wallets.balance');
    }
}
