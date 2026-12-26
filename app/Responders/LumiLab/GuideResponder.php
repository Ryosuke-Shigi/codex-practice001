<?php

namespace App\Responders\LumiLab;

use App\DTO\LinksLauncher\LinkDTO;
use App\DTO\LinksLauncher\LinkListDTO;
use App\DTO\LumiLab\GuideLauncherDTO;
use App\DTO\LumiLab\IntroductionDTO;
use App\Responders\LinksLauncher\LinkDisplayResolver;
use Inertia\Response;
use Inertia\ResponseFactory;

final readonly class GuideResponder
{
    public function __construct(
        private ResponseFactory $inertia,
        private LinkDisplayResolver $display,
    ) {}

    public function top(): Response
    {
        return $this->page('Top', ['enterUrl' => $this->launcherUrl(config('lumilab.entry'))]);
    }

    public function launcher(GuideLauncherDTO $guide): Response
    {
        $result = $guide->result;
        $launcher = $result->linksLauncher;
        abort_if($launcher === null, 404);

        $links = [];
        foreach ($result->links as $link) {
            $links[] = new LinkDTO(
                $link->linkKey,
                $link->destinationLinksLauncherKey !== null
                    ? $this->launcherUrl($link->destinationLinksLauncherKey)
                    : route('lumilab.introduction', ['linkKey' => $link->linkKey], false),
                $this->display->resolve($link, $link->sphereColor),
            );
        }

        return $this->page('Launcher', [
            'navigation' => [
                'topUrl' => route('lumilab.top', absolute: false),
                'parentUrl' => $guide->parentKey === null ? null : $this->launcherUrl($guide->parentKey),
            ],
            'linksLauncher' => [
                'linksLauncherKey' => $launcher->linksLauncherKey,
                'title' => $launcher->title,
                'description' => $launcher->description,
                'initialPresentation' => $result->initialPresentation?->value,
            ],
            'linkList' => (new LinkListDTO($links))->toArray(),
            'selectedLinkKey' => $result->selectedLinkKey,
        ]);
    }

    public function introduction(?IntroductionDTO $item): Response
    {
        abort_if($item === null, 404);

        return $this->page('Introduction', [
            'title' => $item->title,
            'body' => $item->body,
            'navigation' => [
                'topUrl' => route('lumilab.top', absolute: false),
                'parentUrl' => $this->launcherUrl($item->launcherKey, $item->linkKey),
            ],
        ]);
    }

    private function launcherUrl(string $launcherKey, ?string $selectedLinkKey = null): string
    {
        return route('lumilab.launcher', compact('launcherKey', 'selectedLinkKey'), false);
    }

    /** @param array<string, mixed> $props */
    private function page(string $name, array $props): Response
    {
        $factory = clone $this->inertia;
        $factory->setRootView('lumilab.app');

        return $factory->render('LumiLab/'.$name, $props);
    }
}
