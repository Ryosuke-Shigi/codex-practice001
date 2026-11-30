<?php

namespace App\DTO\MimamoriInari;

use Carbon\CarbonImmutable;

/** 生年月日・性別を含まない、基準日時点の計算結果です。 */
final readonly class MilestoneResultDTO
{
    /** @param  list<UnavailableEventDTO>  $unavailableEvents */
    public function __construct(
        public CarbonImmutable $asOfDate,
        public CurrentAgeDTO $currentAge,
        public MilestoneListDTO $events,
        public array $unavailableEvents,
    ) {}
}
