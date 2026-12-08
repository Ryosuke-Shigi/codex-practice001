<?php

namespace App\Http\Controllers\Portfolio;

use App\Actions\LinksLauncher\Queries\ShowLinksLauncherAction;
use App\DTO\LinksLauncher\LinksLauncherReadStatus;
use App\DTO\LinksLauncher\ShowLinksLauncherInputDTO;
use App\DTO\PageTransition\PageTransitionDTO;
use App\Http\Controllers\Controller;
use App\Responders\LinksLauncher\LinksLauncherResponder;
use App\Support\PageTransition\PageTransitionCommon;
use App\Support\Portfolio\PortfolioLinksLauncherDefinition;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

final class PortfolioProjectEntryController extends Controller
{
    public function __invoke(
        Request $request,
        ShowLinksLauncherAction $action,
        LinksLauncherResponder $responder,
    ): Response {
        $selectedLinkKey = $request->query('selectedLinkKey');
        $projectId = $request->query('project');

        // 選択UUIDの指定がないURLに限り、既存の作品IDを変換する。
        if ($selectedLinkKey === null && is_string($projectId)) {
            $selectedLinkKey = PortfolioLinksLauncherDefinition::linkKeyForProject($projectId);
        }

        $input = new ShowLinksLauncherInputDTO(
            PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY,
            is_string($selectedLinkKey) && Str::isUuid($selectedLinkKey) ? $selectedLinkKey : null,
        );

        $result = $action->execute($input);
        if ($result->status === LinksLauncherReadStatus::Available) {
            PageTransitionCommon::configure($request, new PageTransitionDTO(enabled: true));
        }

        return $responder($request, $result);
    }
}
