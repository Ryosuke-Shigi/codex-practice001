<?php

namespace App\DTO\MimamoriInari;

final readonly class MilestoneListDTO
{
    /** @param  list<MilestoneDTO>  $items */
    public function __construct(public array $items) {}
}
