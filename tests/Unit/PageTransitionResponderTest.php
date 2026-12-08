<?php

namespace Tests\Unit;

use App\DTO\PageTransition\PageTransitionDTO;
use App\Responders\PageTransition\PageTransitionResponder;
use Tests\TestCase;

class PageTransitionResponderTest extends TestCase
{
    public function test_missing_or_disabled_dto_returns_an_explicit_off_value(): void
    {
        $responder = $this->app->make(PageTransitionResponder::class);

        $this->assertNull($responder(null));
        $this->assertNull($responder(new PageTransitionDTO(
            enabled: false,
            color: '#f9f9f9',
            image: '/images/transition.png',
        )));
    }

    public function test_enable_only_resolves_config_defaults(): void
    {
        config([
            'page_transition.defaults.color' => '#abcdef',
            'page_transition.defaults.image' => null,
        ]);

        $responder = $this->app->make(PageTransitionResponder::class);

        $this->assertSame([
            'enabled' => true,
            'in_pattern' => 1,
            'out_pattern' => 1,
            'color' => '#abcdef',
            'image' => null,
        ], $responder(new PageTransitionDTO(enabled: true)));
    }

    public function test_invalid_pattern_ids_fall_back_and_explicit_materials_are_retained(): void
    {
        $responder = $this->app->make(PageTransitionResponder::class);

        $this->assertSame([
            'enabled' => true,
            'in_pattern' => 1,
            'out_pattern' => 1,
            'color' => '#112233',
            'image' => '/images/transition.png',
        ], $responder(new PageTransitionDTO(
            enabled: true,
            inPattern: 999,
            outPattern: -1,
            color: '#112233',
            image: '/images/transition.png',
        )));
    }
}

