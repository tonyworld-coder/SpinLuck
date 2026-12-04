<?php

namespace App\Services;

use App\Support\BankNameNormalizer;
use App\Support\PaymentGateways;
use App\Support\PalmPaySignature;
use App\Models\BankAccount;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;

class PalmPayService
{
    public function isConfigured(): bool
    {
        if (! config('palmpay.enabled')) {
            return false;
        }

        return (string) config('palmpay.app_id') !== ''
            && (string) config('palmpay.merchant_private_key') !== ''
            && (string) config('palmpay.platform_public_key') !== '';
    }

    public function appId(): string
    {
        return (string) config('palmpay.app_id');
    }

    /** Pay-in orderStatus 2 = success. Amount in kobo. productType: bank_transfer | pay_wallet. */
    public function createPayInOrder(
        string $orderId,
        int $amountKobo,
        string $notifyUrl,
        string $callbackUrl,
        string $userId,
        ?string $userMobileNo = null,
        string $title = 'SpinLuck wallet funding',
        string $description = 'Wallet deposit',
        string $productType = 'pay_wallet',
    ): array {
        $allowed = PaymentGateways::palmpayPayInMethods();

        if (! in_array($productType, $allowed, true)) {
            throw new RuntimeException('This PalmPay pay-in method is not enabled.');
        }

        $expire = (int) config('palmpay.order_expire_seconds', 1800);
        $expire = max(1800, min(86400, $expire));

        $body = $this->baseBody([
            'orderId' => $orderId,
            'amount' => $amountKobo,
            'currency' => 'NGN',
            'notifyUrl' => $notifyUrl,
            'callBackUrl' => $callbackUrl,
            'title' => $title,
            'description' => $description,
            'userId' => $userId,
            'productType' => $productType,
            'orderExpireTime' => $expire,
            'goodsDetails' => json_encode([
                ['goodsId' => 'wallet_topup', 'goodsName' => 'Wallet funding'],
            ], JSON_THROW_ON_ERROR),
        ]);

        if ($userMobileNo) {
            $body['userMobileNo'] = $userMobileNo;
        }

        return $this->signedPost('/api/v2/payment/merchant/createorder', $body);
    }

    /** @return array<string, mixed> */
    public function queryPayInOrder(?string $orderId = null, ?string $orderNo = null): array
    {
        if (! $orderId && ! $orderNo) {
            throw new RuntimeException('orderId or orderNo is required.');
        }

        $body = $this->baseBody([]);

        if ($orderId) {
            $body['orderId'] = $orderId;
        }

        if ($orderNo) {
            $body['orderNo'] = $orderNo;
        }

        return $this->signedPost('/api/v2/payment/merchant/order/queryStatus', $body);
    }

    /** @return list<array{code: string, name: string}> */
    public function listBanks(): array
    {
        return Cache::remember('palmpay_banks_ng', 86400, function () {
            $data = $this->signedPost('/api/v2/general/merchant/queryBankList', $this->baseBody([
                'businessType' => '0',
            ]));

            $rows = $this->normalizeBankListPayload($data);

            usort($rows, fn ($a, $b) => strcmp($a['name'], $b['name']));

            return $rows;
        });
    }

    public function paystackBankCodeForPalmpaySelection(string $palmpayBankCode, string $bankName): string
    {
        $paystack = app(PaystackService::class);

        if (! $paystack->isConfigured()) {
            throw new RuntimeException('Paystack is required to verify bank account names.');
        }

        $paystackBanks = $paystack->listBanks();
        $palmpayBanks = $this->listBanks();

        $selected = null;

        foreach ($palmpayBanks as $bank) {
            if ($bank['code'] === $palmpayBankCode) {
                $selected = $bank;
                break;
            }
        }

        $targetName = $selected['name'] ?? $bankName;
        $needle = BankNameNormalizer::normalize($targetName);

        foreach ($paystackBanks as $bank) {
            if (BankNameNormalizer::normalize($bank['name']) === $needle) {
                return $bank['code'];
            }
        }

        foreach ($paystackBanks as $bank) {
            $hay = BankNameNormalizer::normalize($bank['name']);

            if ($needle !== '' && (str_contains($hay, $needle) || str_contains($needle, $hay))) {
                return $bank['code'];
            }
        }

        throw new RuntimeException(
            'Could not match this bank for account verification. Try another bank or contact support.',
        );
    }

    public function payoutBankCodeForAccount(BankAccount $bank): string
    {
        $code = (string) $bank->bank_code;

        if ($this->looksLikePalmpayBankCode($code)) {
            return $code;
        }

        $mapped = $this->palmpayBankCodeForName((string) $bank->bank_name);

        if ($mapped) {
            return $mapped;
        }

        throw new RuntimeException(
            'This saved bank uses a Paystack code. Remove the account and add it again using the PalmPay bank list.',
        );
    }

    public function palmpayBankCodeForName(string $bankName): ?string
    {
        $needle = BankNameNormalizer::normalize($bankName);

        if ($needle === '') {
            return null;
        }

        foreach ($this->listBanks() as $bank) {
            if (BankNameNormalizer::normalize($bank['name']) === $needle) {
                return $bank['code'];
            }
        }

        foreach ($this->listBanks() as $bank) {
            $hay = BankNameNormalizer::normalize($bank['name']);

            if (str_contains($hay, $needle) || str_contains($needle, $hay)) {
                return $bank['code'];
            }
        }

        return null;
    }

    public function looksLikePalmpayBankCode(string $code): bool
    {
        $code = trim($code);

        if ($code === '') {
            return false;
        }

        return strlen($code) > 4;
    }

    /** @param  array<string, mixed>  $data */
    protected function normalizeBankListPayload(array $data): array
    {
        $candidates = [];

        if (isset($data['bankList']) && is_array($data['bankList'])) {
            $candidates = $data['bankList'];
        } elseif (array_is_list($data)) {
            $candidates = $data;
        } elseif (isset($data['bankCode'], $data['bankName'])) {
            $candidates = [$data];
        }

        $rows = [];

        foreach ($candidates as $item) {
            if (! is_array($item)) {
                continue;
            }

            $code = (string) ($item['bankCode'] ?? $item['code'] ?? '');
            $name = (string) ($item['bankName'] ?? $item['name'] ?? '');

            if ($code !== '' && $name !== '') {
                $rows[] = ['code' => $code, 'name' => $name];
            }
        }

        if ($rows === []) {
            Log::error('PalmPay queryBankList returned no banks', ['data_keys' => array_keys($data)]);

            throw new RuntimeException('PalmPay bank list was empty.');
        }

        return $rows;
    }

    public function initiatePayout(
        string $orderId,
        int $amountKobo,
        string $payeeBankCode,
        string $payeeBankAccNo,
        string $notifyUrl,
        ?string $payeeName = null,
        string $remark = 'SpinLuck withdrawal',
    ): array {
        $body = $this->baseBody([
            'orderId' => $orderId,
            'amount' => $amountKobo,
            'currency' => 'NGN',
            'payeeBankCode' => $payeeBankCode,
            'payeeBankAccNo' => $payeeBankAccNo,
            'notifyUrl' => $notifyUrl,
            'remark' => $remark,
        ]);

        if ($payeeName) {
            $body['payeeName'] = $payeeName;
        }

        return $this->signedPost('/api/v2/merchant/payment/payout', $body);
    }

    /** @return array<string, mixed> */
    public function queryPayout(?string $orderId = null, ?string $orderNo = null): array
    {
        if (! $orderId && ! $orderNo) {
            throw new RuntimeException('orderId or orderNo is required.');
        }

        $body = $this->baseBody([]);

        if ($orderId) {
            $body['orderId'] = $orderId;
        }

        if ($orderNo) {
            $body['orderNo'] = $orderNo;
        }

        return $this->signedPost('/api/v2/merchant/payment/queryPayStatus', $body);
    }

    public function payInNotifyUrl(): string
    {
        $configured = (string) config('palmpay.payin_notify_url');

        if ($configured !== '') {
            return $this->normalizeNotifyUrl($configured);
        }

        return $this->normalizeNotifyUrl(
            rtrim((string) config('app.url'), '/').'/api/palmpay/webhook/payin',
        );
    }

    public function payoutNotifyUrl(): string
    {
        $configured = (string) config('palmpay.payout_notify_url');

        if ($configured !== '') {
            return $this->normalizeNotifyUrl($configured);
        }

        return $this->normalizeNotifyUrl(
            rtrim((string) config('app.url'), '/').'/api/palmpay/webhook/payout',
        );
    }

    /** Document root is public/ — webhook paths must be /api/..., not /public/api/... */
    protected function normalizeNotifyUrl(string $url): string
    {
        $url = trim($url);

        if ($url === '') {
            return $url;
        }

        return (string) preg_replace('#/public(?=/api/)#', '', $url);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function verifyWebhookPayload(array $payload): bool
    {
        if (! $this->isConfigured()) {
            return false;
        }

        try {
            return PalmPaySignature::verifyCallback(
                $payload,
                (string) config('palmpay.platform_public_key'),
            );
        } catch (\Throwable $e) {
            Log::warning('PalmPay webhook signature verification error', [
                'message' => $e->getMessage(),
            ]);

            return false;
        }
    }

    /** @param  array<string, mixed>  $extra */
    protected function baseBody(array $extra): array
    {
        return array_merge([
            'requestTime' => (int) round(microtime(true) * 1000),
            'version' => (string) config('palmpay.version'),
            'nonceStr' => Str::random(32),
        ], $extra);
    }

    /** @param  array<string, mixed>  $body */
    protected function signedPost(string $path, array $body): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('PalmPay is not configured.');
        }

        $signature = PalmPaySignature::signRequestBody(
            $body,
            (string) config('palmpay.merchant_private_key'),
        );

        $url = rtrim((string) config('palmpay.api_base_url'), '/').$path;

        $response = Http::acceptJson()
            ->withHeaders([
                'CountryCode' => (string) config('palmpay.country_code'),
                'Authorization' => 'Bearer '.$this->appId(),
                'Signature' => $signature,
                'Content-Type' => 'application/json',
            ])
            ->post($url, $body);

        return $this->unwrap($response);
    }

    /** @return array<string, mixed> */
    protected function unwrap(Response $response): array
    {
        $body = $response->json();

        if (! is_array($body)) {
            Log::error('PalmPay invalid response', [
                'status' => $response->status(),
                'body' => $response->body(),
            ]);

            throw new RuntimeException('Invalid response from PalmPay.');
        }

        if (($body['respCode'] ?? null) !== '00000000') {
            throw new RuntimeException((string) ($body['respMsg'] ?? 'PalmPay request failed.'));
        }

        $data = $body['data'] ?? [];

        return is_array($data) ? $data : [];
    }
}
