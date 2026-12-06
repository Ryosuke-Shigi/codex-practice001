<?php

namespace App\DTO\MimamoriInari;

use App\Enums\MimamoriInari\CardCategory;
use App\Enums\MimamoriInari\EventType;
use Carbon\CarbonImmutable;

final readonly class MilestoneDTO
{
    public function __construct(
        public string $id,
        public EventType $eventKey,
        public CardCategory $category,
        public string $baseName,
        public string $displayName,
        public CarbonImmutable $date,
        public int $daysUntil,
        public bool $isToday,
        public ?int $occurrence,
        public string $imageKey,
    ) {}
}
