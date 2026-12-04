<?php

namespace App\Support;

use Illuminate\Http\Request;

class PalmPayWebhookPayload
{
    /**
     * @return array<string, mixed>
     */
    public static function fromRequest(Request $request): array
    {
        $payload = $request->all();

        if ($payload !== []) {
            return self::normalize($payload);
        }

        $raw = trim($request->getContent());

        if ($raw === '') {
            return [];
        }

        $decoded = json_decode($raw, true);

        if (is_array($decoded)) {
            return self::normalize($decoded);
        }

        parse_str($raw, $form);

        return self::normalize(is_array($form) ? $form : []);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public static function normalize(array $payload): array
    {
        if (isset($payload['data']) && is_array($payload['data'])) {
            $payload = array_merge($payload, $payload['data']);
        }

        return $payload;
    }
}
