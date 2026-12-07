<?php

namespace App\DTO\MimamoriInari;

use App\Enums\MimamoriInari\ArtworkKey;
use App\Enums\MimamoriInari\CardCategory;
use App\Enums\MimamoriInari\SupportDateKind;
use App\Enums\MimamoriInari\SupportEventType;
use App\Enums\MimamoriInari\SupportStatus;
use Carbon\CarbonImmutable;

final readonly class SupportMilestoneDTO
{
    public function __construct(
        public string $id,
        public SupportEventType $eventKey,
        public CardCategory $category,
        public string $baseName,
        public string $displayName,
        public ArtworkKey $imageKey,
        public SupportDateKind $dateKind,
        public ?CarbonImmutable $referenceDate,
        public ?CarbonImmutable $periodStart,
        public ?CarbonImmutable $periodEnd,
        public ?CarbonImmutable $deadlineDate,
        public ?int $daysUntil,
        public SupportStatus $status,
        public string $guidance,
        public string $officialUrl,
        public CarbonImmutable $sortDate,
    ) {}
}
