<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PalmPayService;
use RuntimeException;

class PalmPayBankController extends Controller
{
    public function index(PalmPayService $palmpay)
    {
        if (! $palmpay->isConfigured()) {
            return response()->json([
                'message' => 'Bank list is temporarily unavailable. Try again later.',
            ], 503);
        }

        try {
            return response()->json([
                'banks' => $palmpay->listBanks(),
            ]);
        } catch (RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
