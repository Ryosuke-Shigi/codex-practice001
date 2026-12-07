<?php

namespace App\DTO\MimamoriInari;

final readonly class MilestoneListDTO
{
    /** @param  list<MilestoneDTO|SupportMilestoneDTO>  $items */
    public function __construct(public array $items) {}
}
