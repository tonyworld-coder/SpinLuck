<?php

namespace Tests\Unit;

use App\Services\PaystackService;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class PaystackServiceChargeAmountTest extends TestCase
{
    #[DataProvider('matchingChargeCases')]
    public function test_accepts_matching_and_fee_bearing_charges(
        float $expectedNaira,
        array $paystackData,
    ): void {
        $this->assertTrue(
            PaystackService::chargeAmountMatchesNaira($expectedNaira, $paystackData)
        );
    }

    public static function matchingChargeCases(): array
    {
        return [
            'exact amount' => [
                5000.0,
                ['amount' => 500_000],
            ],
            'requested amount with higher paid (customer fees)' => [
                5000.0,
                ['amount' => 517_500, 'requested_amount' => 500_000],
            ],
            'fee within local ceiling without requested_amount' => [
                5000.0,
                ['amount' => 517_500],
            ],
            'net settlement slightly below deposit (merchant fees)' => [
                5000.0,
                ['amount' => 482_500],
            ],
        ];
    }

    #[DataProvider('rejectingChargeCases')]
    public function test_rejects_underpayment_and_excessive_overpayment(
        float $expectedNaira,
        array $paystackData,
    ): void {
        $this->assertFalse(
            PaystackService::chargeAmountMatchesNaira($expectedNaira, $paystackData)
        );
    }

    public static function rejectingChargeCases(): array
    {
        return [
            'underpaid' => [
                5000.0,
                ['amount' => 499_000],
            ],
            'wrong requested amount' => [
                5000.0,
                ['amount' => 517_500, 'requested_amount' => 400_000],
            ],
            'overpayment beyond fee ceiling' => [
                5000.0,
                ['amount' => 600_000],
            ],
        ];
    }
}
