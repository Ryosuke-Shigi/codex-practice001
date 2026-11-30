<?php

namespace App\DTO\MimamoriInari;

use App\Enums\MimamoriInari\EventType;

final readonly class UnavailableEventDTO
{
    public function __construct(
        public EventType $eventKey,
        public int $year,
        public string $reason,
    ) {}
}
