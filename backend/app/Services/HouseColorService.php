<?php

namespace App\Services;

class HouseColorService
{
    /**
     * Kelly maximum-contrast palette — house_number is the stable slot id (1–10).
     */
    /** Default labels when no game context (legacy fallback). */
    public static function duelColors(): array
    {
        return [
            ['number' => 1, 'name' => 'Red', 'color' => '#C10020', 'abbrev' => 'RED'],
            ['number' => 2, 'name' => 'Blue', 'color' => '#00538A', 'abbrev' => 'BLU'],
        ];
    }

    /** Full palette eligible for random 2-Players Game pairs. */
    public static function duelPalette(): array
    {
        return array_merge(self::colors(), [
            ['name' => 'Pink', 'color' => '#FF4DA6', 'abbrev' => 'PNK'],
        ]);
    }

    /**
     * Two distinct colors for a new duel (house_number 1 and 2).
     *
     * @return array<int, array{number: int, name: string, color: string, abbrev: string}>
     */
    public static function randomDuelPair(): array
    {
        $palette = self::duelPalette();
        $count = count($palette);

        if ($count < 2) {
            return self::duelColors();
        }

        for ($attempt = 0; $attempt < 48; $attempt++) {
            $firstIndex = random_int(0, $count - 1);

            do {
                $secondIndex = random_int(0, $count - 1);
            } while ($secondIndex === $firstIndex);

            $first = $palette[$firstIndex];
            $second = $palette[$secondIndex];

            if (self::duelPairIsDistinctEnough($first, $second)) {
                return [
                    [
                        'number' => 1,
                        'name' => $first['name'],
                        'color' => $first['color'],
                        'abbrev' => $first['abbrev'],
                    ],
                    [
                        'number' => 2,
                        'name' => $second['name'],
                        'color' => $second['color'],
                        'abbrev' => $second['abbrev'],
                    ],
                ];
            }
        }

        return self::duelColors();
    }

    /**
     * Reject pairs that are hard to tell apart (similar hue or known confusing combos).
     *
     * @param  array{name: string, color: string}  $a
     * @param  array{name: string, color: string}  $b
     */
    public static function duelPairIsDistinctEnough(array $a, array $b): bool
    {
        $blockedNamePairs = [
            ['Pink', 'Magenta'],
            ['Pink', 'Red'],
            ['Magenta', 'Purple'],
            ['Purple', 'Blue'],
            ['Cyan', 'Blue'],
            ['Yellow', 'Orange'],
        ];

        foreach ($blockedNamePairs as [$n1, $n2]) {
            if (
                ($a['name'] === $n1 && $b['name'] === $n2)
                || ($a['name'] === $n2 && $b['name'] === $n1)
            ) {
                return false;
            }
        }

        $hueDiff = self::hueDifferenceDegrees($a['color'], $b['color']);

        return $hueDiff >= 52;
    }

    private static function hueDifferenceDegrees(string $hexA, string $hexB): float
    {
        $hueA = self::hexHue($hexA);
        $hueB = self::hexHue($hexB);
        $diff = abs($hueA - $hueB);

        return min($diff, 360 - $diff);
    }

    private static function hexHue(string $hex): float
    {
        $hex = ltrim($hex, '#');

        if (strlen($hex) !== 6) {
            return 0.0;
        }

        $r = hexdec(substr($hex, 0, 2)) / 255;
        $g = hexdec(substr($hex, 2, 2)) / 255;
        $b = hexdec(substr($hex, 4, 2)) / 255;
        $max = max($r, $g, $b);
        $min = min($r, $g, $b);
        $delta = $max - $min;

        if ($delta < 0.00001) {
            return 0.0;
        }

        if ($max === $r) {
            $hue = 60 * fmod((($g - $b) / $delta), 6);
        } elseif ($max === $g) {
            $hue = 60 * ((($b - $r) / $delta) + 2);
        } else {
            $hue = 60 * ((($r - $g) / $delta) + 4);
        }

        if ($hue < 0) {
            $hue += 360;
        }

        return $hue;
    }

    public static function colors()
    {
        return [
            ['name' => 'Red', 'color' => '#C10020', 'abbrev' => 'RED'],
            ['name' => 'Blue', 'color' => '#00538A', 'abbrev' => 'BLU'],
            ['name' => 'Green', 'color' => '#007D34', 'abbrev' => 'GRN'],
            ['name' => 'Yellow', 'color' => '#FFB300', 'abbrev' => 'YEL'],
            ['name' => 'Purple', 'color' => '#5B2C6F', 'abbrev' => 'PUR'],
            ['name' => 'Orange', 'color' => '#FF6800', 'abbrev' => 'ORG'],
            ['name' => 'Black', 'color' => '#1F1F1F', 'abbrev' => 'BLK'],
            ['name' => 'Brown', 'color' => '#6B4423', 'abbrev' => 'BRN'],
            ['name' => 'Cyan', 'color' => '#00B4D8', 'abbrev' => 'CYN'],
            ['name' => 'Magenta', 'color' => '#D81B8C', 'abbrev' => 'MAG'],
        ];
    }

    public static function forNumber(int $houseNumber): array
    {
        $colors = self::colors();
        $index = max(0, min($houseNumber - 1, count($colors) - 1));

        return $colors[$index];
    }

    /** @return array{name: string, color: string, abbrev?: string}|null */
    public static function duelPaletteEntryForName(?string $name): ?array
    {
        if ($name === null || $name === '') {
            return null;
        }

        foreach (self::duelPalette() as $entry) {
            if (strcasecmp($entry['name'], $name) === 0) {
                return $entry;
            }
        }

        return null;
    }

    /** @return array{house_number: int, name: string|null, color: string|null} */
    public static function duelSlotForApi(\App\Models\GameHouse $slot): array
    {
        $number = (int) $slot->house_number;
        $name = $slot->house_name;
        $color = $slot->color;

        if ((! $color || $color === '') && $name) {
            $color = self::duelPaletteEntryForName($name)['color'] ?? null;
        }

        return [
            'house_number' => $number,
            'name' => $name,
            'color' => $color,
        ];
    }

    /**
     * Admin / mega lobbies: every client sees the same Kelly colors by house_number (not random per game).
     */
    public static function applyCanonicalPaletteToMegaSlots(iterable $houseSlots): void
    {
        foreach ($houseSlots as $slot) {
            $n = (int) ($slot->house_number ?? 0);

            if ($n < 1) {
                continue;
            }

            $meta = self::forNumber($n);
            $slot->setAttribute('house_name', $meta['name']);
            $slot->setAttribute('color', $meta['color']);
        }
    }

    public static function applyCanonicalPaletteToGame(\App\Models\Game $game): void
    {
        if ($game->is_duel) {
            return;
        }

        if ($game->relationLoaded('houseSlots') && $game->houseSlots) {
            self::applyCanonicalPaletteToMegaSlots($game->houseSlots);
        }

        if ($game->relationLoaded('rounds')) {
            foreach ($game->rounds as $round) {
                if ($round->relationLoaded('house') && $round->house) {
                    $n = (int) $round->house->house_number;

                    if ($n >= 1) {
                        $meta = self::forNumber($n);
                        $round->house->setAttribute('house_name', $meta['name']);
                        $round->house->setAttribute('color', $meta['color']);
                    }
                }
            }
        }
    }

    /** e.g. "Purple · House 5" */
    public static function formatHouseLabel(int $houseNumber): string
    {
        $house = self::forNumber($houseNumber);

        return "{$house['name']} · House {$houseNumber}";
    }

    /**
     * Resolve display name + hex for each staked stage (duel slots use the game's house_name/color).
     *
     * @return list<array{stage: int, house_number: int, name: string, color: string}>
     */
    public static function displayStagesForGameChoices(\App\Models\Game $game, ?array $choices): array
    {
        if (empty($choices)) {
            return [];
        }

        $game->loadMissing('houseSlots');

        $slotsByNumber = [];

        foreach ($game->houseSlots ?? [] as $slot) {
            $slotsByNumber[(int) $slot->house_number] = $slot;
        }

        $normalized = [];

        foreach ($choices as $stage => $houseNumber) {
            $normalized[(int) $stage] = (int) $houseNumber;
        }

        ksort($normalized);

        $out = [];

        foreach ($normalized as $stage => $houseNumber) {
            $slot = $slotsByNumber[$houseNumber] ?? null;

            if ($slot && (filled($slot->house_name) || filled($slot->color))) {
                $name = filled($slot->house_name) ? (string) $slot->house_name : '';
                $color = filled($slot->color) ? (string) $slot->color : '';

                if ($name === '' && $color !== '') {
                    foreach (self::duelPalette() as $entry) {
                        if (strcasecmp($entry['color'], $color) === 0) {
                            $name = $entry['name'];
                            break;
                        }
                    }
                }

                if ($color === '' && $name !== '') {
                    $color = (string) (self::duelPaletteEntryForName($name)['color']
                        ?? self::forNumber($houseNumber)['color']);
                }

                if ($name === '') {
                    $fallback = self::forNumber($houseNumber);
                    $name = $fallback['name'];
                    $color = $color !== '' ? $color : $fallback['color'];
                }

                $out[] = [
                    'stage' => (int) $stage,
                    'house_number' => $houseNumber,
                    'name' => $name,
                    'color' => $color,
                ];

                continue;
            }

            $meta = self::forNumber($houseNumber);

            $out[] = [
                'stage' => (int) $stage,
                'house_number' => $houseNumber,
                'name' => $meta['name'],
                'color' => $meta['color'],
            ];
        }

        return $out;
    }

    /** e.g. "S1 Purple · House 5 → S2 Green · House 3" */
    public static function formatChoicesPath(?array $choices, ?\App\Models\Game $game = null): string
    {
        if (empty($choices)) {
            return '';
        }

        if ($game) {
            $stages = self::displayStagesForGameChoices($game, $choices);
            $multi = count($stages) > 1;
            $parts = [];

            foreach ($stages as $row) {
                $label = "{$row['name']} · House {$row['house_number']}";
                $parts[] = $multi ? "S{$row['stage']} {$label}" : $label;
            }

            return implode(' → ', $parts);
        }

        $normalized = [];

        foreach ($choices as $stage => $houseNumber) {
            $normalized[(int) $stage] = (int) $houseNumber;
        }

        ksort($normalized);

        $parts = [];

        foreach ($normalized as $stage => $houseNumber) {
            $label = self::formatHouseLabel($houseNumber);
            $parts[] = count($normalized) > 1 ? "S{$stage} {$label}" : $label;
        }

        return implode(' → ', $parts);
    }
}
