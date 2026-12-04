<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PaystackService;
use RuntimeException;

class PaystackBankController extends Controller
{
    public function index(PaystackService $paystack)
    {
        try {
            return response()->json([
                'banks' => $paystack->listBanks(),
            ]);
        } catch (RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 503);
        }
    }
}
