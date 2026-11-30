<?php

namespace App\Actions\MimamoriInari\Queries;

use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\DTO\MimamoriInari\MilestoneResultDTO;
use App\Services\MimamoriInari\MilestoneService;

final readonly class GenerateMilestonesAction
{
    public function __construct(private MilestoneService $milestones) {}

    public function __invoke(MilestoneInputDTO $input): MilestoneResultDTO
    {
        return $this->milestones->generate($input);
    }
}
