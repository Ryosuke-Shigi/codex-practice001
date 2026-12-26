<?php

namespace App\DTO\LumiLab;

final readonly class IntroductionDTO
{
    public function __construct(
        public string $launcherKey,
        public string $linkKey,
        public string $title,
        public string $body,
    ) {}
}
