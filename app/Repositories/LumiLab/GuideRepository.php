<?php

namespace App\Repositories\LumiLab;

use App\DTO\LinksLauncher\ButtonSettingsDTO;
use App\DTO\LinksLauncher\LinksLauncherSnapshotDTO;
use App\DTO\LinksLauncher\LinkSnapshotDTO;
use App\DTO\LumiLab\IntroductionDTO;
use App\Enums\LinksLauncher\ButtonContent;
use App\Repositories\LinksLauncher\LinksLauncherRepositoryInterface;
use DateTimeImmutable;
use Illuminate\Contracts\Config\Repository as Config;

final readonly class GuideRepository implements LinksLauncherRepositoryInterface
{
    public function __construct(private Config $config) {}

    public function find(string $linksLauncherKey): ?LinksLauncherSnapshotDTO
    {
        $launcher = $this->config->get('lumilab.launchers.'.$linksLauncherKey);

        return $launcher === null ? null : new LinksLauncherSnapshotDTO(
            $linksLauncherKey, $launcher['title'], null, false,
        );
    }

    public function findVisibleLinks(string $linksLauncherKey): array
    {
        $links = [];
        foreach ($this->config->get('lumilab.launchers.'.$linksLauncherKey.'.links', []) as $key => $item) {
            $links[] = new LinkSnapshotDTO(
                linkKey: $key,
                title: $item['title'],
                description: $item['description'] ?? null,
                selectionImageReference: $item['image'] ?? null,
                selectionImagePosterReference: null,
                sphereColor: $item['color'],
                iconImageReference: $item['icon'] ?? null,
                lucideIconName: $item['lucide'] ?? null,
                backgroundColor: $this->config->get('lumilab.display.background'),
                backgroundImageReference: $item['background'] ?? null,
                backgroundImagePosterReference: null,
                backgroundImageEntranceAnimationName: null,
                backgroundEffectName: null,
                destinationLinksLauncherKey: $item['launcher'] ?? null,
                destinationPageUrl: null,
                // タイトル必須の設定データにはDBの更新日時がない。共通の無題表示には使わない。
                updatedAt: new DateTimeImmutable('@0'),
                button: new ButtonSettingsDTO(
                    shape: null,
                    content: ButtonContent::tryFrom($item['content'] ?? $this->config->get('lumilab.display.content')),
                    forwardEffectId: null,
                    returnEffectId: null,
                ),
            );
        }

        return $links;
    }

    public function parentKey(string $launcherKey): ?string
    {
        foreach ($this->config->get('lumilab.launchers') as $key => $launcher) {
            foreach ($launcher['links'] as $item) {
                if (($item['launcher'] ?? null) === $launcherKey) {
                    return $key;
                }
            }
        }

        return null;
    }

    public function introduction(string $linkKey): ?IntroductionDTO
    {
        foreach ($this->config->get('lumilab.launchers') as $key => $launcher) {
            $item = $launcher['links'][$linkKey] ?? null;
            if (isset($item['body'])) {
                return new IntroductionDTO(
                    launcherKey: $key,
                    linkKey: $linkKey,
                    title: $item['title'],
                    body: $item['body'],
                    color: $item['color'],
                    sections: $item['sections'] ?? [],
                    illustration: $item['illustration'] ?? null,
                );
            }
        }

        return null;
    }
}
