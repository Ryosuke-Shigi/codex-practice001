<?php

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

final class LumiLabTopTest extends TestCase
{
    private const HOST = 'https://lumilab.ada-works.dev';

    private const FIRST = '/materials/service-guides/first';

    protected function setUp(): void
    {
        parent::setUp();
        config(['inertia.pages.paths' => [resource_path('js/Pages')]]);
        $this->withoutVite();
    }

    public function test_only_the_dedicated_host_serves_the_first_guide(): void
    {
        foreach (['/', self::FIRST] as $path) {
            $this->get(self::HOST.$path)->assertOk()
                ->assertSee('サービス案内 | Lumilab')
                ->assertDontSee('Portfolio')
                ->assertInertia(fn (AssertableInertia $page) => $page->component('LumiLab/Top')->url($path));
        }

        foreach (['/projects', '/portfolio/links-launcher', '/lab/lumilab-project-mock',
            '/materials/service-guides/other', '/unknown'] as $path) {
            $this->get(self::HOST.$path)->assertNotFound();
        }
    }

    public function test_portfolio_and_other_hosts_keep_their_routes(): void
    {
        foreach (['https://ada-works.dev', 'https://other.test', 'https://lumilab.ada-works.dev.example'] as $host) {
            $this->get($host.'/')->assertOk()
                ->assertInertia(fn (AssertableInertia $page) => $page->component('Welcome'));
            $this->get($host.self::FIRST)->assertNotFound();
        }
    }

    public function test_portfolio_projects_and_existing_mock_remain_available(): void
    {
        foreach (['/projects', '/lab/lumilab-project-mock'] as $path) {
            $this->get('https://ada-works.dev'.$path)->assertOk()
                ->assertDontSee('サービス案内 | Lumilab');
        }
    }
}
