<?php

namespace App\DTO\MimamoriInari;

final readonly class CurrentAgeDTO
{
    public function __construct(
        public int $years,
        public int $months,
    ) {}
}
