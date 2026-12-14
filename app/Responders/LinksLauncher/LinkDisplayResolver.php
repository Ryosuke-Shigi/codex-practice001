<?php

namespace App\Responders\LinksLauncher;

use App\DTO\LinksLauncher\LinkDTO;
use App\DTO\LinksLauncher\LinkSnapshotDTO;
use App\Enums\LinksLauncher\ButtonContent;
use App\Enums\LinksLauncher\ButtonShape;
use DateTimeZone;

/**
 * @phpstan-import-type LinkDisplayValues from LinkDTO
 */
final class LinkDisplayResolver
{
    private const SPHERE_PALETTE = [
        '#22d3ee', '#14b8a6', '#f472b6', '#60a5fa', '#facc15', '#4ade80', '#a78bfa', '#fb923c',
    ];

    private const DEFAULT_BACKGROUND = '#0e1b2b';

    /**
     * 指定済みの球体色と同じ一覧での重複を避け、候補が尽きた場合だけ再利用します。
     *
     * @param  list<LinkSnapshotDTO>  $links
     * @return array<string, string>
     */
    public function assignSphereColors(array $links): array
    {
        $colors = [];
        $sphereLinks = [];
        foreach ($links as $link) {
            $shape = $link->button?->shape;
            $isSphere = $shape === null
                ? $link->button?->content !== null || $this->imageSource($link->selectionImageReference) === null
                : $shape === ButtonShape::Sphere;
            if (! $isSphere) {
                continue;
            }

            $sphereLinks[] = $link;
            $configuredColor = $this->hexColor($link->sphereColor);
            if ($configuredColor !== null) {
                $colors[$link->linkKey] = $configuredColor;
            }
        }

        $availableColors = array_values(array_diff(self::SPHERE_PALETTE, array_map('strtolower', $colors)));
        shuffle($availableColors);

        foreach ($sphereLinks as $link) {
            $colors[$link->linkKey] ??= array_pop($availableColors)
                ?? self::SPHERE_PALETTE[array_rand(self::SPHERE_PALETTE)];
        }

        return $colors;
    }

    /**
     * @return LinkDisplayValues
     */
    public function resolve(LinkSnapshotDTO $link, ?string $sphereColor): array
    {
        $button = $link->button;
        $assets = $this->resolveButtonAssets($link, $button?->content);
        $title = $this->nonBlankLabel($link->title)
            ?? 'NO_NAME：'.$link->updatedAt->setTimezone(new DateTimeZone('Asia/Tokyo'))->format('Y-m-d H:i');
        $label = $this->nonBlankLabel($button?->label);
        $hasButton = $button?->shape !== null || $button?->content !== null || $label !== null;
        $backgroundImage = $this->imageSource($link->backgroundImageReference);

        return [
            'title' => $title,
            ...($hasButton ? ['button' => [
                'shape' => $button->shape?->value,
                'content' => $button->content?->value,
                'label' => $label ?? $title,
            ]] : []),
            'description' => $this->optionalText($link->description),
            'selectionDisplayType' => $assets['selectionImageSource'] !== null ? 'image' : 'sphere',
            'selectionImageSource' => $assets['selectionImageSource'],
            'selectionImagePosterSource' => $assets['selectionImagePosterSource'],
            'sphereColor' => $sphereColor,
            'sphereShadowColor' => $sphereColor === null ? null : $this->sphereShadow($sphereColor),
            'iconImageSource' => $assets['iconImageSource'],
            'lucideIconName' => $assets['lucideIconName'],
            'backgroundColor' => $this->hexColor($link->backgroundColor) ?? self::DEFAULT_BACKGROUND,
            'backgroundImageSource' => $backgroundImage,
            'backgroundImagePosterSource' => $backgroundImage === null ? null : $this->imageSource($link->backgroundImagePosterReference),
            'backgroundImageEntranceAnimationName' => $backgroundImage === null
                ? null
                : ($this->optionalText($link->backgroundImageEntranceAnimationName) ?? 'fade-in'),
            'backgroundEffectName' => $this->optionalText($link->backgroundEffectName),
            ...$this->resolvePanelColors($sphereColor ?? $this->hexColor($link->sphereColor)),
        ];
    }

    /**
     * 内容未指定のときだけ従来の選択画像を優先する。文字だけならアイコンも不要。
     *
     * @return array{selectionImageSource: ?string, selectionImagePosterSource: ?string, iconImageSource: ?string, lucideIconName: ?string}
     */
    public function resolveButtonAssets(LinkSnapshotDTO $link, ?ButtonContent $content): array
    {
        $selectionImage = $content === null ? $this->imageSource($link->selectionImageReference) : null;
        $needsIcon = $selectionImage === null && $content !== ButtonContent::Text;
        $iconImage = $needsIcon ? $this->imageSource($link->iconImageReference) : null;

        return [
            'selectionImageSource' => $selectionImage,
            'selectionImagePosterSource' => $selectionImage === null ? null : $this->imageSource($link->selectionImagePosterReference),
            'iconImageSource' => $iconImage,
            'lucideIconName' => $needsIcon && $iconImage === null
                ? ($this->optionalText($link->lucideIconName) ?? 'Link')
                : null,
        ];
    }

    private function nonBlankLabel(?string $value): ?string
    {
        return preg_match('/\S/u', $value ?? '') ? $value : null;
    }

    private function optionalText(?string $value): ?string
    {
        return $value === null || trim($value) === '' ? null : $value;
    }

    private function imageSource(?string $path): ?string
    {
        // 初版の画像はアプリに同梱するため、公開ルートからの同一オリジンのパスを扱う。
        if ($path === null || ! str_starts_with($path, '/') || str_starts_with($path, '//')) {
            return null;
        }

        return preg_match('/[\x00-\x20\x7f]/', $path) || str_contains($path, '\\') ? null : $path;
    }

    private function hexColor(?string $color): ?string
    {
        return $color !== null && preg_match('/^#[0-9a-f]{6}$/iD', $color) ? $color : null;
    }

    private function sphereShadow(string $color): string
    {
        return sprintf(
            'rgba(%d, %d, %d, 0.38)',
            hexdec(substr($color, 1, 2)),
            hexdec(substr($color, 3, 2)),
            hexdec(substr($color, 5, 2)),
        );
    }

    /**
     * 説明欄の暗い下地を前提に、球体色から明るいアクセントを作ります。
     *
     * @return array{accentColor: string, textColor: string}
     */
    private function resolvePanelColors(?string $color): array
    {
        $channels = str_split(substr($color ?? '#22d3ee', 1), 2);
        $accent = array_map(static fn (string $channel): int => (int) round(hexdec($channel) * 0.55 + 255 * 0.45), $channels);

        return [
            'accentColor' => sprintf('#%02x%02x%02x', ...$accent),
            'textColor' => '#f8fafc',
        ];
    }
}
