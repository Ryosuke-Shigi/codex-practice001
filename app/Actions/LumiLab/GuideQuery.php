<?php

namespace App\Actions\LumiLab;

use App\Actions\LinksLauncher\Queries\ShowLinksLauncherAction;
use App\DTO\LinksLauncher\ShowLinksLauncherInputDTO;
use App\DTO\LumiLab\GuideLauncherDTO;
use App\DTO\LumiLab\IntroductionDTO;
use App\Repositories\LumiLab\GuideRepository;

final readonly class GuideQuery
{
    public function __construct(
        private GuideRepository $guides,
        private ShowLinksLauncherAction $show,
    ) {}

    public function launcher(ShowLinksLauncherInputDTO $input): GuideLauncherDTO
    {
        return new GuideLauncherDTO(
            $this->show->execute($input),
            $this->guides->parentKey($input->linksLauncherKey),
        );
    }

    public function introduction(string $linkKey): ?IntroductionDTO
    {
        return $this->guides->introduction($linkKey);
    }
}
