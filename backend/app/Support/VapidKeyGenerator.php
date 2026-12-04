<?php

namespace App\Support;

use RuntimeException;

class VapidKeyGenerator
{
    /**
     * @return array{publicKey: string, privateKey: string} Base64url-encoded keys
     */
    public static function create(): array
    {
        if (class_exists(\Minishlink\WebPush\VAPID::class)) {
            return \Minishlink\WebPush\VAPID::createVapidKeys();
        }

        if (! extension_loaded('openssl')) {
            throw new RuntimeException('OpenSSL extension is required to generate VAPID keys.');
        }

        $resource = openssl_pkey_new([
            'curve_name' => 'prime256v1',
            'private_key_type' => OPENSSL_KEYTYPE_EC,
        ]);

        if ($resource === false) {
            throw new RuntimeException('Could not generate EC key pair.');
        }

        $details = openssl_pkey_get_details($resource);

        if ($details === false || empty($details['ec']['x']) || empty($details['ec']['y'])) {
            throw new RuntimeException('Invalid EC key details.');
        }

        $privateKey = self::extractPrivateScalar($resource);
        $publicKey = "\x04".$details['ec']['x'].$details['ec']['y'];

        return [
            'publicKey' => self::base64UrlEncode($publicKey),
            'privateKey' => self::base64UrlEncode($privateKey),
        ];
    }

    private static function extractPrivateScalar($resource): string
    {
        $exported = '';
        openssl_pkey_export($resource, $exported);

        if (! preg_match('/-----BEGIN EC PRIVATE KEY-----(.*?)-----END EC PRIVATE KEY-----/s', $exported, $matches)) {
            throw new RuntimeException('Could not export private key.');
        }

        $der = base64_decode(str_replace(["\r", "\n", ' '], '', $matches[1]), true);

        if ($der === false) {
            throw new RuntimeException('Could not decode private key DER.');
        }

        $offset = strpos($der, "\x04\x20");

        if ($offset === false) {
            throw new RuntimeException('Could not locate private scalar in DER.');
        }

        return substr($der, $offset + 2, 32);
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
