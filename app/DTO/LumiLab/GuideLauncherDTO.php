<?php

namespace App\DTO\LumiLab;

use App\DTO\LinksLauncher\ShowLinksLauncherResultDTO;

final readonly class GuideLauncherDTO
{
    public function __construct(
        public ShowLinksLauncherResultDTO $result,
        public ?string $parentKey,
        public ?string $fixedPresentation,
    ) {}
}
