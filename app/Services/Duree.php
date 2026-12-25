<?php

namespace App\Services;

use Carbon\CarbonInterface;

class Duree
{
    /** « 12 min », « 3 h 05 », « 2 j ». */
    public static function texte(CarbonInterface $depuis): string
    {
        $m = (int) $depuis->diffInMinutes(now(), true);

        return match (true) {
            $m < 60 => "$m min",
            $m < 1440 => intdiv($m, 60).' h '.str_pad((string) ($m % 60), 2, '0', STR_PAD_LEFT),
            default => intdiv($m, 1440).' j',
        };
    }
}
