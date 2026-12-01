<?php

namespace App\DTO\MimamoriInari;

use App\Enums\MimamoriInari\Gender;
use Carbon\CarbonImmutable;

/** 検証済みの入力と、リクエスト内で固定した基準日です。 */
final readonly class MilestoneInputDTO
{
    public function __construct(
        public CarbonImmutable $birthDate,
        public Gender $gender,
        public CarbonImmutable $asOfDate,
    ) {}
}
