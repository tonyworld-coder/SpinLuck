<?php

namespace App\Support;

use RuntimeException;

class PalmPaySignature
{
    /**
     * Build canonical key=value string (sorted ASCII keys, non-empty values, trim).
     *
     * @param  array<string, mixed>  $params
     */
    public static function canonicalString(array $params, bool $excludeSign = true): string
    {
        if ($excludeSign) {
            unset($params['sign']);
        }

        $filtered = [];

        foreach ($params as $key => $value) {
            if ($value === null || $value === '') {
                continue;
            }

            if (is_array($value) || is_object($value)) {
                continue;
            }

            if (is_bool($value)) {
                $value = $value ? 'true' : 'false';
            }

            $filtered[(string) $key] = trim((string) $value);
        }

        ksort($filtered, SORT_STRING);

        $parts = [];

        foreach ($filtered as $key => $value) {
            $parts[] = $key.'='.$value;
        }

        return implode('&', $parts);
    }

    public static function md5Upper(string $canonical): string
    {
        return strtoupper(md5($canonical));
    }

    /**
     * @param  array<string, mixed>  $body
     */
    public static function signRequestBody(array $body, string $merchantPrivateKey): string
    {
        $md5Str = self::md5Upper(self::canonicalString($body));

        return self::rsaSha1Sign($md5Str, $merchantPrivateKey);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public static function verifyCallback(array $payload, string $platformPublicKey): bool
    {
        $sign = $payload['sign'] ?? null;

        if (! is_string($sign) || $sign === '') {
            return false;
        }

        $sign = urldecode($sign);
        $md5Str = self::md5Upper(self::canonicalString($payload));

        return self::rsaSha1Verify($md5Str, $sign, $platformPublicKey);
    }

    protected static function rsaSha1Sign(string $digest, string $privateKeyMaterial): string
    {
        $key = openssl_pkey_get_private(self::normalizePrivateKey($privateKeyMaterial));

        if ($key === false) {
            throw new RuntimeException('PalmPay merchant private key is invalid.');
        }

        $signature = '';

        if (! openssl_sign($digest, $signature, $key, OPENSSL_ALGO_SHA1)) {
            throw new RuntimeException('Could not sign PalmPay request.');
        }

        return base64_encode($signature);
    }

    protected static function rsaSha1Verify(string $digest, string $signatureBase64, string $publicKeyMaterial): bool
    {
        $key = openssl_pkey_get_public(self::normalizePublicKey($publicKeyMaterial));

        if ($key === false) {
            throw new RuntimeException('PalmPay platform public key is invalid.');
        }

        $signature = base64_decode($signatureBase64, true);

        if ($signature === false) {
            return false;
        }

        return openssl_verify($digest, $signature, $key, OPENSSL_ALGO_SHA1) === 1;
    }

    protected static function normalizePrivateKey(string $key): string
    {
        $key = str_replace('\\n', "\n", trim($key));

        if (str_contains($key, 'BEGIN')) {
            return $key;
        }

        $key = preg_replace('/\s+/', '', $key) ?? $key;

        return "-----BEGIN PRIVATE KEY-----\n"
            .chunk_split($key, 64, "\n")
            ."-----END PRIVATE KEY-----";
    }

    protected static function normalizePublicKey(string $key): string
    {
        $key = str_replace('\\n', "\n", trim($key));

        if (str_contains($key, 'BEGIN')) {
            return $key;
        }

        $key = preg_replace('/\s+/', '', $key) ?? $key;

        return "-----BEGIN PUBLIC KEY-----\n"
            .chunk_split($key, 64, "\n")
            ."-----END PUBLIC KEY-----";
    }
}
