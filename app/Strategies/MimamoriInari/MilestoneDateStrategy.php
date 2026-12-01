<?php

namespace App\Strategies\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\Enums\MimamoriInari\EventType;
use Carbon\CarbonImmutable;

interface MilestoneDateStrategy
{
    /**
     * 指定年の候補日だけを返します。暦依存の方式には解決済みの暦データを渡します。
     *
     * @param  array<string, mixed>  $rule
     */
    public function dateForYear(
        EventType $event,
        MilestoneInputDTO $input,
        int $year,
        array $rule,
        ?CalendarYearDTO $calendar = null,
    ): ?CarbonImmutable;
}
