<?php

namespace App\DTO\PageTransition;

/** 個別画面がリクエスト内で指定する遷移設定。nullの値はConfigの既定値を使います。 */
final readonly class PageTransitionDTO
{
    public function __construct(
        public bool $enabled = false,
        public ?int $inPattern = null,
        public ?int $outPattern = null,
        public ?string $color = null,
        public ?string $image = null,
    ) {}
}
