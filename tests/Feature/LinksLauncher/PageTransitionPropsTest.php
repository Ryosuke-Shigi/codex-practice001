<?php

namespace Tests\Feature\LinksLauncher;

use App\Models\Link;
use App\Models\LinkPage;
use App\Models\LinksLauncher;
use App\Support\Portfolio\PortfolioLinksLauncherDefinition;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PageTransitionPropsTest extends TestCase
{
    private const PORTFOLIO = '/portfolio/links-launcher';

    protected function setUp(): void
    {
        parent::setUp();

        config(['database.connections.page_transition_feature_test' => [
            'driver' => 'sqlite',
            'database' => ':memory:',
            'foreign_key_constraints' => true,
        ]]);
        DB::setDefaultConnection('page_transition_feature_test');
        Schema::clearResolvedInstance('db.schema');

        $migration = require database_path('migrations/2026_11_23_000000_create_links_lanchar_tables.php');
        $migration->up();
        (require database_path('migrations/2026_12_14_000001_create_link_button_settings_table.php'))->up();
    }

    public function test_public_portfolio_entry_uses_the_default_transition_even_without_links(): void
    {
        $launcher = LinksLauncher::query()->create([
            'links_launcher_key' => PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY,
        ]);

        $this->get(self::PORTFOLIO)->assertOk()->assertInertia(fn (Assert $props) => $props
            ->component('LinksLauncher/Show', false)
            ->has('linkList.links', 0)
            ->where('pageTransition.enabled', true)
            ->where('pageTransition.in_pattern', 1)
            ->where('pageTransition.out_pattern', 1)
            ->where('pageTransition.color', fn (string $color): bool => $color !== '')
            ->where('pageTransition.image', null)
            ->etc());

        $page = LinkPage::query()->create(['url' => '/']);
        Link::query()->create([
            'owner_links_launcher_key' => $launcher->links_launcher_key,
            'destination_page_id' => $page->getKey(),
        ]);

        $this->get(self::PORTFOLIO)->assertOk()->assertInertia(fn (Assert $props) => $props
            ->has('linkList.links', 1)
            ->where('pageTransition.enabled', true)
            ->where('pageTransition.in_pattern', 1)
            ->where('pageTransition.out_pattern', 1)
            ->etc());

        $this->get('/links-launchers/'.$launcher->links_launcher_key)->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->component('LinksLauncher/Show', false)
                ->where('pageTransition', null)
                ->etc());
        $this->get('/')->assertOk()->assertInertia(fn (Assert $props) => $props
            ->where('pageTransition', null)
            ->etc());
    }

    public function test_partial_responses_explicitly_replace_previous_transition_settings(): void
    {
        $launcher = LinksLauncher::query()->create([
            'links_launcher_key' => PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY,
        ]);
        $initialResponse = $this->get(self::PORTFOLIO)->assertOk();
        $version = Assert::fromTestResponse($initialResponse)->toArray()['version'];
        $this->assertIsString($version);
        $inertiaHeaders = [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => $version,
        ];

        $this->get(self::PORTFOLIO, $inertiaHeaders)
            ->assertOk()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'LinksLauncher/Show')
            ->assertJsonPath('props.pageTransition.enabled', true);

        $headers = $inertiaHeaders + [
            'X-Inertia-Partial-Component' => 'LinksLauncher/Show',
            'X-Inertia-Partial-Data' => 'selectedLinkKey',
        ];

        foreach ([self::PORTFOLIO, '/links-launchers/'.$launcher->links_launcher_key, self::PORTFOLIO] as $url) {
            $response = $this->get($url, $headers)->assertOk()
                ->assertHeader('X-Inertia', 'true')
                ->assertJsonStructure(['props' => ['selectedLinkKey', 'pageTransition']]);

            if ($url === self::PORTFOLIO) {
                $response->assertJsonPath('props.pageTransition.enabled', true);
            } else {
                $response->assertJsonPath('props.pageTransition', null);
            }
        }
    }

    public function test_unpublished_and_missing_portfolio_entries_do_not_enable_the_transition(): void
    {
        $this->get(self::PORTFOLIO)->assertNotFound();

        $launcher = LinksLauncher::query()->create([
            'links_launcher_key' => PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY,
            'title' => 'private fixture',
        ]);

        $launcher->delete();

        $this->get(self::PORTFOLIO)->assertNotFound()->assertInertia(fn (Assert $props) => $props
            ->component('LinksLauncher/Unavailable', false)
            ->where('pageTransition', null)
            ->missing('linksLauncher')
            ->etc());
    }
}
