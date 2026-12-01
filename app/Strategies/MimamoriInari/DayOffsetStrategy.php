<?php

namespace App\Strategies\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\Enums\MimamoriInari\EventType;
use Carbon\CarbonImmutable;
use LogicException;

final class DayOffsetStrategy implements MilestoneDateStrategy
{
    public function dateForYear(
        EventType $event,
        MilestoneInputDTO $input,
        int $year,
        array $rule,
        ?CalendarYearDTO $calendar = null,
    ): ?CarbonImmutable {
        $days = array_key_exists('days_by_gender', $rule)
            ? ($rule['days_by_gender'][$input->gender->value] ?? null)
            : ($rule['days'] ?? null);

        if (! is_int($days) || $days < 0) {
            throw new LogicException('Invalid milestone day offset.');
        }

        $date = $input->birthDate->addDays($days);

        return $date->year === $year ? $date : null;
    }
}
