<?php

namespace App\Strategies\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\Enums\MimamoriInari\EventType;
use Carbon\CarbonImmutable;
use LogicException;

final class ExternalCalendarDateStrategy implements MilestoneDateStrategy
{
    public function dateForYear(
        EventType $event,
        MilestoneInputDTO $input,
        int $year,
        array $rule,
        ?CalendarYearDTO $calendar = null,
    ): ?CarbonImmutable {
        if ($calendar === null) {
            throw new LogicException('Calendar milestone requires yearly calendar data.');
        }

        return match ($event) {
            EventType::Setsubun => $calendar->setsubunDate,
            EventType::Tsukimi => $calendar->tsukimiDate,
            default => throw new LogicException('Unknown calendar milestone.'),
        };
    }
}
