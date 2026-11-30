<?php

namespace App\Factories\MimamoriInari;

use App\Enums\MimamoriInari\CalculationType;
use App\Strategies\MimamoriInari\AgeYearFixedDateStrategy;
use App\Strategies\MimamoriInari\DayOffsetStrategy;
use App\Strategies\MimamoriInari\ExternalCalendarDateStrategy;
use App\Strategies\MimamoriInari\FixedMonthDayStrategy;
use App\Strategies\MimamoriInari\MilestoneDateStrategy;
use App\Strategies\MimamoriInari\MonthYearAnniversaryStrategy;

/** 定義された計算方式とStrategyの対応だけを保持します。 */
final readonly class MilestoneDateStrategyFactory
{
    public function __construct(
        private DayOffsetStrategy $dayOffset,
        private MonthYearAnniversaryStrategy $anniversary,
        private FixedMonthDayStrategy $fixedDate,
        private AgeYearFixedDateStrategy $ageYearFixedDate,
        private ExternalCalendarDateStrategy $externalCalendarDate,
    ) {}

    public function make(CalculationType $calculation): MilestoneDateStrategy
    {
        return match ($calculation) {
            CalculationType::DayOffset => $this->dayOffset,
            CalculationType::MonthYearAnniversary => $this->anniversary,
            CalculationType::FixedMonthDay => $this->fixedDate,
            CalculationType::AgeYearFixedDate => $this->ageYearFixedDate,
            CalculationType::ExternalCalendarDate => $this->externalCalendarDate,
        };
    }
}
