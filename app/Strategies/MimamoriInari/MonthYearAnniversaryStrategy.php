<?php

namespace App\Strategies\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\Enums\MimamoriInari\EventType;
use Carbon\CarbonImmutable;
use LogicException;

final class MonthYearAnniversaryStrategy implements MilestoneDateStrategy
{
    public function dateForYear(
        EventType $event,
        MilestoneInputDTO $input,
        int $year,
        array $rule,
        ?CalendarYearDTO $calendar = null,
    ): ?CarbonImmutable {
        if (isset($rule['months']) && is_int($rule['months']) && $rule['months'] > 0) {
            $date = $input->birthDate->addMonthsNoOverflow($rule['months']);

            return $date->year === $year ? $date : null;
        }

        if (isset($rule['minimum_years']) && is_int($rule['minimum_years']) && $rule['minimum_years'] > 0) {
            $years = $year - $input->birthDate->year;

            // 元の誕生日を起点とし、平年の2/28を翌年以降に引き継ぎません。
            return $years >= $rule['minimum_years'] ? $input->birthDate->addYearsNoOverflow($years) : null;
        }

        throw new LogicException('Invalid milestone anniversary rule.');
    }
}
