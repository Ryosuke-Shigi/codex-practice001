<?php

namespace App\Enums\LinksLauncher;

enum Presentation: string
{
    case Carousel = 'carousel';
    case Single = 'single';

    public static function resolve(?string $id): self
    {
        return self::tryFrom($id ?? '') ?? self::Carousel;
    }
}
