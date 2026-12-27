<?php

namespace App\DTO\LumiLab;

final readonly class IntroductionDTO
{
    /** @param  list<array{heading: string, image: string, feature: string, items: list<string>}>  $sections */
    public function __construct(
        public string $launcherKey,
        public string $linkKey,
        public string $title,
        public string $body,
        public string $color,
        public array $sections,
        public ?string $illustration,
    ) {}
}
