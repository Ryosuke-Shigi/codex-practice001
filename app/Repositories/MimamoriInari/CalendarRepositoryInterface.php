<?php

namespace App\Repositories\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;

/** 公開の西暦年だけを入力とする暦データの取得境界です。 */
interface CalendarRepositoryInterface
{
    public function getYear(int $year): CalendarYearDTO;
}
