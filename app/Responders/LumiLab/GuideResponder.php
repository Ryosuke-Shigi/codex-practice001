<?php

namespace App\Responders\LumiLab;

use App\DTO\LinksLauncher\LinkDTO;
use App\DTO\LinksLauncher\LinkListDTO;
use App\DTO\LumiLab\GuideLauncherDTO;
use App\DTO\LumiLab\IntroductionDTO;
use App\DTO\PageTransition\PageTransitionDTO;
use App\Responders\LinksLauncher\LinkDisplayResolver;
use App\Support\PageTransition\PageTransitionCommon;
use Illuminate\Http\Request;
use Inertia\Response;
use Inertia\ResponseFactory;

final readonly class GuideResponder
{
    public function __construct(
        private ResponseFactory $inertia,
        private LinkDisplayResolver $display,
        private Request $request,
    ) {}

    public function top(): Response
    {
        $entry = config('lumilab.entry');
        $url = $this->launcherUrl($entry);

        return $this->page('Top', [
            'enterUrl' => $url,
            'scene' => config('lumilab.scenes.top'),
            'tagline' => config('lumilab.tagline'),
        ], [$url => PageTransitionCommon::effect($this->request, $entry)]);
    }

    public function launcher(GuideLauncherDTO $guide): Response
    {
        $result = $guide->result;
        $launcher = $result->linksLauncher;
        abort_if($launcher === null, 404);

        $targets = [];
        $inbound = PageTransitionCommon::effect($this->request, $launcher->linksLauncherKey);
        if ($inbound && $guide->parentKey !== null) {
            $targets[$this->launcherUrl($guide->parentKey)] = ['reverse' => true] + $inbound;
        } elseif ($inbound && $launcher->linksLauncherKey === config('lumilab.entry')) {
            foreach (['lumilab.top', 'lumilab.materials.service-guides.first'] as $route) {
                $targets[route($route, absolute: false)] = ['reverse' => true] + $inbound;
            }
        }

        $links = [];
        $items = config("lumilab.launchers.$launcher->linksLauncherKey.links");
        foreach ($result->links as $link) {
            $child = $link->destinationLinksLauncherKey;
            // 紹介の直開きと同じ本文の有無を基準に、選択専用の球にはURLも演出も作らない。
            $destination = null;
            if ($child !== null) {
                $destination = $this->launcherUrl($child);
            } elseif (isset($items[$link->linkKey]['body'])) {
                $destination = route('lumilab.introduction', ['linkKey' => $link->linkKey], false);
            }
            if ($destination !== null) {
                $targets[$destination] = PageTransitionCommon::effect($this->request, $child ?? $link->linkKey);
            }
            $links[] = new LinkDTO(
                $link->linkKey,
                $destination,
                $this->display->resolve($link, $link->sphereColor),
            );
        }

        return $this->page('Launcher', [
            'scene' => config("lumilab.scenes.$launcher->linksLauncherKey"),
            'navigation' => [
                'topUrl' => route('lumilab.top', absolute: false),
                'topAliases' => [route('lumilab.materials.service-guides.first', absolute: false)],
                'parentUrl' => $guide->parentKey === null ? null : $this->launcherUrl($guide->parentKey),
            ],
            'linksLauncher' => [
                'linksLauncherKey' => $launcher->linksLauncherKey,
                'title' => $launcher->title,
                'description' => $launcher->description,
                'initialPresentation' => $result->initialPresentation?->value,
                'fixedPresentation' => $guide->fixedPresentation,
                'showPresentationSwitch' => config("lumilab.launchers.$launcher->linksLauncherKey.showPresentationSwitch", true),
                'showTopLink' => config("lumilab.launchers.$launcher->linksLauncherKey.showTopLink", true),
            ],
            'linkList' => (new LinkListDTO($links))->toArray(),
            'selectedLinkKey' => $result->selectedLinkKey,
        ], $targets);
    }

    public function introduction(?IntroductionDTO $item): Response
    {
        abort_if($item === null, 404);

        $return = PageTransitionCommon::effect($this->request, $item->linkKey);
        $list = $this->launcherUrl($item->launcherKey);

        return $this->page('Introduction', [
            'title' => $item->title,
            'body' => $item->body,
            'color' => $item->color,
            'sections' => $item->sections,
            'illustration' => $item->illustration,
            'navigation' => [
                'topUrl' => route('lumilab.top', absolute: false),
                'parentUrl' => $this->launcherUrl($item->launcherKey, $item->linkKey),
            ],
        ], $return ? [$list => ['reverse' => true] + $return] : []);
    }

    private function launcherUrl(string $launcherKey, ?string $selectedLinkKey = null): string
    {
        return route('lumilab.launcher', compact('launcherKey', 'selectedLinkKey'), false);
    }

    /**
     * @param  array<string, mixed>  $props
     * @param  array<string, array<string, mixed>|null>  $targets
     */
    private function page(string $name, array $props, array $targets = []): Response
    {
        $targets = array_filter($targets);
        if ($targets !== []) {
            PageTransitionCommon::configure($this->request, new PageTransitionDTO(
                enabled: true,
                color: config('lumilab.display.background'),
            ));
            $props['transitionTargets'] = $targets;
        }

        $factory = clone $this->inertia;
        $factory->setRootView('lumilab.app');

        return $factory->render('LumiLab/'.$name, $props);
    }
}
