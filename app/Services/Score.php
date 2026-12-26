<?php

namespace App\Services;

/**
 * Score NEWS2 (Royal College of Physicians, 2017), échelle 1 de saturation.
 * Il aide à repérer un patient qui s'aggrave ; il ne pose aucun diagnostic.
 */
class Score
{
    /** @param array $c temperature, pouls, tension_sys, spo2, frequence_resp, oxygene, conscience_alteree */
    public static function news2(array $c): int
    {
        return array_sum(self::points($c));
    }

    /** @return array<string, int> */
    public static function points(array $c): array
    {
        [$t, $p, $s, $o, $r] = [(float) $c['temperature'], $c['pouls'], $c['tension_sys'], $c['spo2'], $c['frequence_resp']];

        return [
            'respiration' => match (true) { $r <= 8 => 3, $r <= 11 => 1, $r <= 20 => 0, $r <= 24 => 2, default => 3 },
            'saturation' => match (true) { $o <= 91 => 3, $o <= 93 => 2, $o <= 95 => 1, default => 0 },
            'oxygene' => ! empty($c['oxygene']) ? 2 : 0,
            'tension' => match (true) { $s <= 90 => 3, $s <= 100 => 2, $s <= 110 => 1, $s <= 219 => 0, default => 3 },
            'pouls' => match (true) { $p <= 40 => 3, $p <= 50 => 1, $p <= 90 => 0, $p <= 110 => 1, $p <= 130 => 2, default => 3 },
            'conscience' => ! empty($c['conscience_alteree']) ? 3 : 0,
            'temperature' => match (true) { $t <= 35.0 => 3, $t <= 36.0 => 1, $t <= 38.0 => 0, $t <= 39.0 => 1, default => 2 },
        ];
    }
}
