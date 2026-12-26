<?php

namespace App\Http\Controllers\LumiLab;

use App\Actions\LumiLab\GuideQuery;
use App\DTO\LinksLauncher\ShowLinksLauncherInputDTO;
use App\Responders\LumiLab\GuideResponder;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Response;

final readonly class GuideController
{
    public function __construct(private GuideQuery $query, private GuideResponder $responder) {}

    public function launcher(Request $request, string $launcherKey): Response
    {
        $selected = $request->query('selectedLinkKey');
        $input = new ShowLinksLauncherInputDTO(
            $launcherKey,
            is_string($selected) && Str::isUuid($selected) ? $selected : null,
        );

        return $this->responder->launcher($this->query->launcher($input));
    }

    public function introduction(string $linkKey): Response
    {
        return $this->responder->introduction($this->query->introduction($linkKey));
    }
}
