<?php

namespace Tests\Unit\LinksLauncher;

use App\DTO\LinksLauncher\ButtonSettingsDTO;
use App\DTO\LinksLauncher\LinkSnapshotDTO;
use App\Enums\LinksLauncher\ButtonContent;
use App\Enums\LinksLauncher\ButtonShape;
use App\Responders\LinksLauncher\LinkDisplayResolver;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

class LinkDisplayResolverTest extends TestCase
{
    public function test_unconfigured_spheres_get_distinct_colors_without_using_configured_sphere_colors(): void
    {
        $links = [
            $this->link('unset-first'),
            $this->link('image', '#60a5fa', '/images/selection.gif'),
            $this->link('configured-green', '#4ADE80'),
            $this->link('blank', ''),
            $this->link('configured-pink', '#f472b6'),
            $this->link('unset-last'),
        ];

        $colors = (new LinkDisplayResolver)->assignSphereColors($links);

        $this->assertCount(5, $colors);
        $this->assertArrayNotHasKey('image', $colors);
        $this->assertSame('#4ADE80', $colors['configured-green']);
        $this->assertSame('#f472b6', $colors['configured-pink']);

        // 候補色の具体的な割り当て順ではなく、一覧内の重複回避を検証する。
        $assigned = array_map('strtolower', [
            $colors['unset-first'],
            $colors['blank'],
            $colors['unset-last'],
        ]);
        $this->assertCount(3, array_unique($assigned));
        $this->assertNotContains('#4ade80', $assigned);
        $this->assertNotContains('#f472b6', $assigned);
    }

    public function test_every_sphere_still_gets_a_color_when_the_palette_is_exhausted(): void
    {
        $links = array_map(fn (int $index): LinkSnapshotDTO => $this->link('sphere-'.$index), range(1, 12));

        $colors = (new LinkDisplayResolver)->assignSphereColors($links);

        $this->assertEqualsCanonicalizing(array_map(fn (LinkSnapshotDTO $link): string => $link->linkKey, $links), array_keys($colors));
        foreach ($colors as $color) {
            $this->assertMatchesRegularExpression('/\A#[0-9a-f]{6}\z/i', $color);
        }
    }

    public function test_explicit_content_selects_only_the_needed_assets_even_with_a_selection_image(): void
    {
        $resolver = new LinkDisplayResolver;
        $link = $this->link('mixed', selectionImage: '/selection.svg', poster: '/still.png', icon: '/icon.svg', lucide: 'Star');

        $this->assertSame([
            'selectionImageSource' => '/selection.svg',
            'selectionImagePosterSource' => '/still.png',
            'iconImageSource' => null,
            'lucideIconName' => null,
        ], $resolver->resolveButtonAssets($link, null));

        foreach ([ButtonContent::Icon, ButtonContent::Both, ButtonContent::Text] as $content) {
            $this->assertSame([
                'selectionImageSource' => null,
                'selectionImagePosterSource' => null,
                'iconImageSource' => $content === ButtonContent::Text ? null : '/icon.svg',
                'lucideIconName' => null,
            ], $resolver->resolveButtonAssets($link, $content));
        }
    }

    public function test_icon_fallback_keeps_the_existing_path_and_name_rules(): void
    {
        $resolver = new LinkDisplayResolver;
        $link = $this->link('unsafe', selectionImage: '//other/image', poster: '/still.png', icon: '//other/icon', lucide: 'Star');

        foreach ([null, ButtonContent::Icon, ButtonContent::Both] as $content) {
            $this->assertSame([
                'selectionImageSource' => null,
                'selectionImagePosterSource' => null,
                'iconImageSource' => null,
                'lucideIconName' => 'Star',
            ], $resolver->resolveButtonAssets($link, $content));
        }
        $assets = $resolver->resolveButtonAssets($this->link('empty', lucide: '  '), ButtonContent::Icon);
        $this->assertSame('Link', $assets['lucideIconName']);
    }

    public function test_explicit_sphere_gets_a_color_even_with_a_selection_image(): void
    {
        $links = [
            $this->link('explicit', '#123456', '/image.svg', button: new ButtonSettingsDTO(ButtonShape::Sphere, ButtonContent::Icon, null, null)),
            $this->link('automatic', selectionImage: '/image.svg'),
            $this->link('effect', selectionImage: '/image.svg', button: new ButtonSettingsDTO(null, null, 'fade', null)),
            $this->link('card', button: new ButtonSettingsDTO(ButtonShape::Card, ButtonContent::Text, null, null)),
            $this->link('plain', button: new ButtonSettingsDTO(ButtonShape::None, ButtonContent::Icon, null, null)),
        ];

        $this->assertSame(['explicit' => '#123456'], (new LinkDisplayResolver)->assignSphereColors($links));
    }

    public function test_blank_button_label_and_unicode_blank_title_use_the_generated_name(): void
    {
        $resolver = new LinkDisplayResolver;
        foreach ([null, '　 '] as $label) {
            $link = $this->link('blank', button: new ButtonSettingsDTO(ButtonShape::None, ButtonContent::Text, null, null, $label), title: '　');
            $display = $resolver->resolve($link, null);

            $this->assertSame('NO_NAME：2026-11-23 00:15', $display['title']);
            $this->assertSame($display['title'], $display['button']['label']);
        }
    }

    private function link(
        string $key,
        ?string $sphereColor = null,
        ?string $selectionImage = null,
        ?string $poster = null,
        ?string $icon = null,
        ?string $lucide = null,
        ?ButtonSettingsDTO $button = null,
        ?string $title = null,
    ): LinkSnapshotDTO {
        return new LinkSnapshotDTO(
            linkKey: $key,
            button: $button,
            title: $title,
            description: null,
            selectionImageReference: $selectionImage,
            selectionImagePosterReference: $poster,
            sphereColor: $sphereColor,
            iconImageReference: $icon,
            lucideIconName: $lucide,
            backgroundColor: null,
            backgroundImageReference: null,
            backgroundImagePosterReference: null,
            backgroundImageEntranceAnimationName: null,
            backgroundEffectName: null,
            destinationLinksLauncherKey: null,
            destinationPageUrl: null,
            updatedAt: new DateTimeImmutable('2026-11-23T00:15:00+09:00'),
        );
    }
}
