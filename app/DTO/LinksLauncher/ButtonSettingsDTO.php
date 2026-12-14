<?php

namespace App\DTO\LinksLauncher;

use App\Enums\LinksLauncher\ButtonContent;
use App\Enums\LinksLauncher\ButtonShape;

/** 効果IDは保存値。演出の適用可否は遷移側で判定する。 */
final readonly class ButtonSettingsDTO
{
    public function __construct(
        public ?ButtonShape $shape,
        public ?ButtonContent $content,
        public ?string $forwardEffectId,
        public ?string $returnEffectId,
        public ?string $label = null,
    ) {}
}
