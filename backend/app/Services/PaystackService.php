<?php

namespace App\Services;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class PaystackService
{
    protected function secret(): string
    {
        $key = (string) config('paystack.secret_key');

        if ($key === '') {
            throw new RuntimeException('Paystack is not configured.');
        }

        return $key;
    }

    public function isConfigured(): bool
    {
        return (string) config('paystack.secret_key') !== '';
    }

    protected function baseUrl(): string
    {
        return rtrim((string) config('paystack.payment_url'), '/');
    }

    protected function request(string $method, string $path, array $data = []): array
    {
        $response = Http::withToken($this->secret())
            ->acceptJson()
            ->{$method}($this->baseUrl().$path, $data);

        return $this->parse($response);
    }

    protected function parse(Response $response): array
    {
        $body = $response->json();

        if (! ($body['status'] ?? false)) {
            $message = $body['message'] ?? 'Paystack request failed.';

            throw new RuntimeException($message);
        }

        return $body['data'] ?? [];
    }

    /** @return list<array{code: string, name: string}> */
    public function listBanks(): array
    {
        return Cache::remember('paystack_banks_ng', 86400, function () {
            $response = Http::withToken($this->secret())
                ->acceptJson()
                ->get($this->baseUrl().'/bank', [
                    'country' => 'nigeria',
                    'perPage' => 100,
                ]);

            $body = $response->json();

            if (! ($body['status'] ?? false)) {
                throw new RuntimeException($body['message'] ?? 'Could not load banks.');
            }

            $banks = $body['data'] ?? [];

            usort($banks, fn ($a, $b) => strcmp($a['name'] ?? '', $b['name'] ?? ''));

            return array_map(fn ($bank) => [
                'code' => (string) ($bank['code'] ?? ''),
                'name' => (string) ($bank['name'] ?? ''),
            ], $banks);
        });
    }

    /** @return array{account_name: string, account_number: string} */
    public function resolveAccount(string $accountNumber, string $bankCode): array
    {
        $response = Http::withToken($this->secret())
            ->acceptJson()
            ->get($this->baseUrl().'/bank/resolve', [
                'account_number' => $accountNumber,
                'bank_code' => $bankCode,
            ]);

        return $this->parse($response);
    }

    public function createTransferRecipient(
        string $accountName,
        string $accountNumber,
        string $bankCode,
    ): string {
        $data = $this->request('post', '/transferrecipient', [
            'type' => 'nuban',
            'name' => $accountName,
            'account_number' => $accountNumber,
            'bank_code' => $bankCode,
            'currency' => 'NGN',
        ]);

        $code = $data['recipient_code'] ?? null;

        if (! $code) {
            throw new RuntimeException('Paystack did not return a transfer recipient.');
        }

        return $code;
    }

    /** @return array<string, mixed> */
    public function initiateTransfer(
        int $amountKobo,
        string $recipientCode,
        string $reference,
        string $reason = 'SpinLuck withdrawal',
    ): array {
        return $this->request('post', '/transfer', [
            'source' => 'balance',
            'amount' => $amountKobo,
            'recipient' => $recipientCode,
            'reference' => $reference,
            'reason' => $reason,
        ]);
    }

    /**
     * Whether Paystack charge/verify payload matches our stored NGN amount.
     * Live checkout may report a higher `amount` when the customer bears transaction fees;
     * `requested_amount` (when present) reflects the initialized deposit amount.
     *
     * @param  array<string, mixed>  $paystackChargeData
     */
    public static function chargeAmountMatchesNaira(float $expectedNaira, array $paystackChargeData): bool
    {
        $expectedKobo = (int) round($expectedNaira * 100);

        if ($expectedKobo <= 0) {
            return false;
        }

        $paidKobo = (int) ($paystackChargeData['amount'] ?? 0);
        $requestedKobo = array_key_exists('requested_amount', $paystackChargeData)
            ? (int) $paystackChargeData['requested_amount']
            : null;

        if ($paidKobo === $expectedKobo) {
            return true;
        }

        if ($paidKobo < $expectedKobo) {
            $shortfall = $expectedKobo - $paidKobo;

            return $shortfall > 0 && $shortfall <= self::maxCustomerFeeKobo($expectedKobo);
        }

        if ($requestedKobo !== null && $requestedKobo === $expectedKobo) {
            return true;
        }

        $feeDelta = $paidKobo - $expectedKobo;

        return $feeDelta > 0 && $feeDelta <= self::maxCustomerFeeKobo($expectedKobo);
    }

    /** Upper bound for customer-borne Paystack fees (NGN local cards), in kobo. */
    public static function maxCustomerFeeKobo(int $expectedKobo): int
    {
        $percentFee = min((int) ceil($expectedKobo * 0.015), 200_000);

        return $percentFee + 10_000;
    }

    public static function normalizeName(string $name): string
    {
        $name = preg_replace('/[^a-z0-9\s]/i', ' ', strtolower($name)) ?? '';
        $name = preg_replace('/\s+/', ' ', trim($name)) ?? '';

        return $name;
    }

    public static function nameMatchScore(string $profileName, string $bankAccountName): int
    {
        $a = self::normalizeName($profileName);
        $b = self::normalizeName($bankAccountName);

        if ($a === '' || $b === '') {
            return 0;
        }

        similar_text($a, $b, $percent);

        return (int) round($percent);
    }
}
