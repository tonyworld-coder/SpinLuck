<?php

namespace App\Services;

use App\Support\PalmPaySignature;
use Illuminate\Http\Client\Response;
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

    /** Pay-in orderStatus 2 = success. Amount in kobo. */
    public function createPayInOrder(
        string $orderId,
        int $amountKobo,
        string $notifyUrl,
        string $callbackUrl,
        string $userId,
        ?string $userMobileNo = null,
        string $title = 'SpinLuck wallet funding',
        string $description = 'Wallet deposit',
    ): array {
        $body = $this->baseBody([
            'orderId' => $orderId,
            'amount' => $amountKobo,
            'currency' => 'NGN',
            'notifyUrl' => $notifyUrl,
            'callBackUrl' => $callbackUrl,
            'title' => $title,
            'description' => $description,
            'userId' => $userId,
            'productType' => (string) config('palmpay.product_type'),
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
            return $configured;
        }

        return rtrim((string) config('app.url'), '/').'/api/palmpay/webhook/payin';
    }

    public function payoutNotifyUrl(): string
    {
        $configured = (string) config('palmpay.payout_notify_url');

        if ($configured !== '') {
            return $configured;
        }

        return rtrim((string) config('app.url'), '/').'/api/palmpay/webhook/payout';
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
