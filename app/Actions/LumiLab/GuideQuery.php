<?php

namespace App\Actions\LumiLab;

use App\Actions\LinksLauncher\Queries\ShowLinksLauncherAction;
use App\DTO\LinksLauncher\ShowLinksLauncherInputDTO;
use App\DTO\LumiLab\GuideLauncherDTO;
use App\DTO\LumiLab\IntroductionDTO;
use App\Repositories\LumiLab\GuidePresentationRepository;
use App\Repositories\LumiLab\GuideRepository;

final readonly class GuideQuery
{
    public function __construct(
        private GuideRepository $guides,
        private GuidePresentationRepository $presentations,
        private ShowLinksLauncherAction $show,
    ) {}

    public function launcher(ShowLinksLauncherInputDTO $input): GuideLauncherDTO
    {
        // 専用表示は共通の切替候補やPortfolioの初期表示設定には加えない。
        $presentation = $this->presentations->find($input->linksLauncherKey)->presentationId;

        return new GuideLauncherDTO(
            $this->show->execute($input),
            $this->guides->parentKey($input->linksLauncherKey),
            $presentation === 'ordered-list' ? $presentation : null,
        );
    }

    public function introduction(string $linkKey): ?IntroductionDTO
    {
        return $this->guides->introduction($linkKey);
    }
}
