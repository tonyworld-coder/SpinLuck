<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PaystackService;
use RuntimeException;

class PalmPayBankController extends Controller
{
    /** Bank list for PalmPay flows — delegated to Paystack until PalmPay list is wired. */
    public function index(PaystackService $paystack)
    {
        if (! $paystack->isConfigured()) {
            return response()->json([
                'message' => 'Bank list is temporarily unavailable. Try again later.',
            ], 503);
        }

        try {
            return response()->json([
                'banks' => $paystack->listBanks(),
            ]);
        } catch (RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
