<?php

namespace App\DTO\MimamoriInari;

use Carbon\CarbonImmutable;

/** 暦の取得元で確定した年別日付。日付を確定できない場合は null です。 */
final readonly class CalendarYearDTO
{
    /** @param  array<string, string>  $unavailableReasons  日付が欠落した行事のキーごとの理由です。 */
    public function __construct(
        public int $year,
        public ?CarbonImmutable $setsubunDate = null,
        public ?CarbonImmutable $tsukimiDate = null,
        public string $provider = 'fixture',
        public string $dataVersion = 'fixture-v1',
        public bool $annualOccurrenceGuaranteed = false,
        public array $unavailableReasons = [],
    ) {}
}
