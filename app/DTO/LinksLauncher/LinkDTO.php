<?php

namespace App\DTO\LinksLauncher;

/**
 * @phpstan-type LinkDisplayValues array{
 *     title: string,
 *     button?: array{shape: 'sphere'|'square'|'card'|'none'|null, content: 'icon'|'text'|'both'|null, label: string},
 *     description: ?string,
 *     selectionDisplayType: 'image'|'sphere',
 *     selectionImageSource: ?string,
 *     selectionImagePosterSource: ?string,
 *     sphereColor: ?string,
 *     sphereShadowColor: ?string,
 *     iconImageSource: ?string,
 *     lucideIconName: ?string,
 *     backgroundColor: string,
 *     backgroundImageSource: ?string,
 *     backgroundImagePosterSource: ?string,
 *     backgroundImageEntranceAnimationName: ?string,
 *     backgroundEffectName: ?string,
 *     accentColor: string,
 *     textColor: string
 * }
 * @phpstan-type LinkProps array{linkKey: string, destinationUrl: ?string, displayValues: LinkDisplayValues, forwardEffect?: 'fade', returnEffect?: 'fade'}
 */
final readonly class LinkDTO
{
    /**
     * @param  LinkDisplayValues  $displayValues
     * @param  'fade'|null  $forwardEffect
     * @param  'fade'|null  $returnEffect
     */
    public function __construct(
        public string $linkKey,
        public ?string $destinationUrl,
        public array $displayValues,
        public ?string $forwardEffect = null,
        public ?string $returnEffect = null,
    ) {}

    /**
     * @return LinkProps
     */
    public function toArray(): array
    {
        return [
            'linkKey' => $this->linkKey,
            'destinationUrl' => $this->destinationUrl,
            'displayValues' => $this->displayValues,
            ...($this->forwardEffect !== null ? ['forwardEffect' => $this->forwardEffect] : []),
            ...($this->returnEffect !== null ? ['returnEffect' => $this->returnEffect] : []),
        ];
    }
}
