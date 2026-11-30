<?php

namespace App\Strategies\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\Enums\MimamoriInari\EventType;
use Carbon\CarbonImmutable;
use LogicException;

final class FixedMonthDayStrategy implements MilestoneDateStrategy
{
    public function dateForYear(
        EventType $event,
        MilestoneInputDTO $input,
        int $year,
        array $rule,
        ?CalendarYearDTO $calendar = null,
    ): CarbonImmutable {
        $month = $rule['month'] ?? null;
        $day = $rule['day'] ?? null;

        if (! is_int($month) || ! is_int($day) || ! checkdate($month, $day, $year)) {
            throw new LogicException('Invalid fixed milestone date.');
        }

        return CarbonImmutable::createMidnightDate($year, $month, $day, $input->asOfDate->getTimezone());
    }
}
