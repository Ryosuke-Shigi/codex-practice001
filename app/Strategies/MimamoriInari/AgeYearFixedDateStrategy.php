<?php

namespace App\Strategies\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\Enums\MimamoriInari\EventType;
use Carbon\CarbonImmutable;
use LogicException;

final readonly class AgeYearFixedDateStrategy implements MilestoneDateStrategy
{
    public function __construct(private FixedMonthDayStrategy $fixedDate) {}

    public function dateForYear(
        EventType $event,
        MilestoneInputDTO $input,
        int $year,
        array $rule,
        ?CalendarYearDTO $calendar = null,
    ): ?CarbonImmutable {
        $ages = $rule['ages_by_gender'][$input->gender->value] ?? null;

        if (! is_array($ages)) {
            throw new LogicException('Invalid age-year milestone rule.');
        }

        // 七五三は行事当日の満年齢ではなく、生まれ年と行事年の差で決まります。
        if (! in_array($year - $input->birthDate->year, $ages, true)) {
            return null;
        }

        return $this->fixedDate->dateForYear($event, $input, $year, $rule);
    }
}
