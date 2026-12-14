<?php

namespace Tests\Feature\LinksLauncher;

use App\Models\Link;
use App\Models\LinksLauncher;
use App\Support\Portfolio\PortfolioLinksLauncherDefinition;
use Database\Seeders\PortfolioLinksLauncherSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PortfolioLinksLauncherSeederTest extends TestCase
{
    private const MIMAMORI_INARI_LINK_KEY = 'b0cbc855-8170-452f-85e9-fd636de3c288';

    protected function setUp(): void
    {
        parent::setUp();

        // 実Seederを繰り返すテストは専用のインメモリ接続に限る。
        config(['database.connections.portfolio_launcher_seeder_test' => [
            'driver' => 'sqlite',
            'database' => ':memory:',
            'foreign_key_constraints' => true,
        ]]);
        DB::setDefaultConnection('portfolio_launcher_seeder_test');
        Schema::clearResolvedInstance('db.schema');

        $migration = require database_path('migrations/2026_11_23_000000_create_links_lanchar_tables.php');
        $migration->up();
        (require database_path('migrations/2026_12_14_000001_create_link_button_settings_table.php'))->up();
    }

    public function test_portfolio_entry_reuses_the_current_projects_and_destinations_in_order(): void
    {
        $this->seed(PortfolioLinksLauncherSeeder::class);

        // 既存8作品の順・遷移先・UUIDを保ち、みまもりイナリを末尾へ追加する。
        $titles = [
            'API Discovery Hub',
            'DanceShortsRadar',
            'DanceShortsAnalyzer',
            'Japan Quake Wave Map',
            'LumiLab',
            '工事発注管理',
            'イベント・カードカレンダー',
            'アプリログ',
            'みまもりイナリ',
        ];
        $destinations = [
            '/projects?project=api-discovery-hub&view=stages',
            '/projects?project=dance-shorts-radar&view=stages',
            '/projects?project=dance-shorts-analyzer&view=stages',
            '/projects?project=japan-quake-wave-map&view=stages',
            '/projects?project=lumilab&view=stages',
            '/projects?project=construction-order&view=stages',
            '/projects?project=event-card-calendar&view=stages',
            '/projects/logs',
            '/mimamori-inari',
        ];
        $linkKeys = [
            'fc17a8ad-71ee-4267-9b13-199de53588bd',
            '85120ed9-0e99-4ebd-b718-79d2ec92afae',
            '2c5862b2-2d33-44dc-96e9-774258515151',
            '0005d739-0dbd-451b-a0bf-85391fd2ca52',
            'da18de98-536e-400e-b43c-ec62eea8a101',
            '750108e6-c508-427a-9470-fa3772d4b8e2',
            '37f167be-6f93-48eb-9385-edfaa5d88b8c',
            '0f174154-65ed-4747-8fda-6ebb25057468',
            self::MIMAMORI_INARI_LINK_KEY,
        ];
        $radarLink = Link::query()->where('title', 'DanceShortsRadar')->sole();
        $analyzerLink = Link::query()->where('title', 'DanceShortsAnalyzer')->sole();

        $this->get('/portfolio/links-launcher?project=dance-shorts-radar')
            ->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->component('LinksLauncher/Show', false)
                ->where('linksLauncher.linksLauncherKey', PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY)
                ->where('selectedLinkKey', $radarLink->link_key)
                ->has('linkList.links', count($titles))
                ->where('linkList.links', fn ($links): bool => array_column($links->all(), 'destinationUrl') === $destinations
                    && array_column($links->all(), 'linkKey') === $linkKeys
                    && array_column(array_column($links->all(), 'displayValues'), 'title') === $titles)
                ->where('linkList.links.5.displayValues.selectionDisplayType', 'sphere')
                ->where('linkList.links.5.displayValues.backgroundColor', '#12201c')
                ->where('linkList.links.5.displayValues.sphereColor', '#4ade80')
                ->where('linkList.links.5.displayValues.lucideIconName', 'Building2')
                ->where('linkList.links.5.displayValues.selectionImageSource', null)
                ->where('linkList.links.5.displayValues.backgroundImageSource', null)
                ->etc()
            );

        $this->get('/portfolio/links-launcher?project=dance-shorts-radar&selectedLinkKey='.$analyzerLink->link_key)
            ->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->where('selectedLinkKey', $analyzerLink->link_key)
                ->etc()
            );
    }

    public function test_an_unknown_project_keeps_the_existing_first_link_selection(): void
    {
        $this->assertNull(PortfolioLinksLauncherDefinition::linkKeyForProject('unknown-project'));
        $this->assertNull(PortfolioLinksLauncherDefinition::destinationUrlForProject('unknown-project'));
        $this->seed(PortfolioLinksLauncherSeeder::class);

        $this->get('/portfolio/links-launcher?project=unknown-project')
            ->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->where('selectedLinkKey', 'fc17a8ad-71ee-4267-9b13-199de53588bd')
                ->etc()
            );
    }

    public function test_the_four_image_projects_reference_the_accepted_assets_and_static_posters(): void
    {
        $this->seed(PortfolioLinksLauncherSeeder::class);

        $assets = [
            'API Discovery Hub' => [
                'api-discovery-hub',
                'selection-quality-animated-v2.svg',
                'selection-quality-poster-v2.svg',
                'background-v1.gif',
                'background-poster-v1.png',
                'icon-globe-search-v1.png',
            ],
            'DanceShortsRadar' => [
                'dance-shorts-radar',
                'selection-quality-animated-v2.svg',
                'selection-quality-poster-v2.svg',
                'background-v1.gif',
                'background-v1.png',
                'icon-radar-v1.png',
            ],
            'DanceShortsAnalyzer' => [
                'dance-shorts-analyzer',
                'selection-quality-animated-v2.svg',
                'selection-quality-poster-v2.svg',
                'background-v1.gif',
                'background-poster-v1.png',
                'icon-bar-chart-v1.png',
            ],
            'Japan Quake Wave Map' => [
                'japan-quake-wave-map',
                'selection-quality-animated-v2.svg',
                'selection-quality-poster-v2.svg',
                'background-v2.gif',
                'background-poster-v1.png',
                'icon-radar-v1.png',
            ],
        ];
        $referenceColumns = [
            'selection_image_reference',
            'selection_image_poster_reference',
            'background_image_reference',
            'background_image_poster_reference',
            'icon_image_reference',
        ];

        foreach ($assets as $title => $files) {
            $projectId = array_shift($files);
            $link = Link::query()->where('title', $title)->sole();
            $assetRoot = 'images/links-launcher/portfolio/'.$projectId.'/';
            foreach (array_combine($referenceColumns, $files) as $column => $fileName) {
                $this->assertIsString($link->{$column}, $title.' '.$column);
                $this->assertSame($assetRoot.$fileName, ltrim($link->{$column}, '/'), $title.' '.$column);
                $this->assertFileExists(public_path($assetRoot.$fileName));
            }
        }

        $this->assertSame('aquaParticles', Link::query()->where('title', 'API Discovery Hub')->sole()->background_effect_name);
        $this->assertNull(Link::query()->where('title', 'Japan Quake Wave Map')->sole()->background_effect_name);
    }

    public function test_mimamori_inari_is_selected_with_its_adopted_static_assets(): void
    {
        $this->seed(PortfolioLinksLauncherSeeder::class);

        $assetRoot = '/images/mimamoriinari/links-launcher/';
        $selection = $assetRoot.'selection.svg';
        $background = $assetRoot.'background.svg';
        $icon = $assetRoot.'icon.svg';

        $this->get('/portfolio/links-launcher?project=mimamori-inari')
            ->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->where('selectedLinkKey', self::MIMAMORI_INARI_LINK_KEY)
                ->where('linkList.links.8.linkKey', self::MIMAMORI_INARI_LINK_KEY)
                ->where('linkList.links.8.destinationUrl', '/mimamori-inari')
                ->where('linkList.links.8.displayValues.selectionDisplayType', 'image')
                ->where('linkList.links.8.displayValues.selectionImageSource', $selection)
                ->where('linkList.links.8.displayValues.selectionImagePosterSource', $selection)
                ->where('linkList.links.8.displayValues.backgroundImageSource', $background)
                ->where('linkList.links.8.displayValues.backgroundImagePosterSource', $background)
                ->where('linkList.links.8.displayValues.iconImageSource', null)
                ->etc()
            );

        $link = Link::query()->where('link_key', self::MIMAMORI_INARI_LINK_KEY)->sole();
        $this->assertSame($icon, $link->icon_image_reference);
        foreach ([$selection, $background, $icon] as $source) {
            $this->assertFileExists(public_path(ltrim($source, '/')));
        }

        // 選択画像がない場合だけ、同梱アイコンを公開する既存の代替表示を確認する。
        $link->update(['selection_image_reference' => null]);
        $this->get('/portfolio/links-launcher?project=mimamori-inari')
            ->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->where('selectedLinkKey', self::MIMAMORI_INARI_LINK_KEY)
                ->where('linkList.links.8.displayValues.selectionDisplayType', 'sphere')
                ->where('linkList.links.8.displayValues.selectionImageSource', null)
                ->where('linkList.links.8.displayValues.selectionImagePosterSource', null)
                ->where('linkList.links.8.displayValues.iconImageSource', $icon)
                ->etc()
            );
    }

    public function test_reseeding_preserves_keys_unchanged_timestamps_and_soft_deleted_records(): void
    {
        $this->seed(PortfolioLinksLauncherSeeder::class);

        $launcher = LinksLauncher::query()->where('links_launcher_key', PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY)->sole();
        $removedLink = $launcher->links()->where('title', 'LumiLab')->sole();
        $removedLink->delete();
        $launcher->links()->where('title', '工事発注管理')->sole()->update(['is_visible' => false]);
        $customLink = $launcher->links()->create(['title' => '初期定義外のLink']);
        $launcher->delete();
        $previousState = $this->linkState($launcher);
        $previousLauncherUpdate = $launcher->getRawOriginal('updated_at');
        $previousLauncherDeletion = $launcher->getRawOriginal('deleted_at');

        $this->travel(1)->hour();
        try {
            $this->seed(PortfolioLinksLauncherSeeder::class);
        } finally {
            $this->travelBack();
        }

        $this->assertDatabaseCount('links_launchers', 1);
        $this->assertDatabaseCount('link_pages', 9);
        $this->assertDatabaseCount('links', 10);
        $this->assertSame($previousState, $this->linkState($launcher));
        $this->assertSame($previousLauncherUpdate, $launcher->refresh()->getRawOriginal('updated_at'));
        $this->assertSame($previousLauncherDeletion, $launcher->getRawOriginal('deleted_at'));
        $this->assertSoftDeleted($launcher);
        $this->assertSoftDeleted($removedLink);
        $this->assertModelExists($customLink);
    }

    public function test_seeder_soft_deletes_only_the_explicit_launcher_and_link_keys(): void
    {
        $this->seed(PortfolioLinksLauncherSeeder::class);

        $launcher = LinksLauncher::query()->where('links_launcher_key', PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY)->sole();
        $linkToDelete = $launcher->links()->where('title', 'LumiLab')->sole();
        $linkToKeep = $launcher->links()->where('title', '工事発注管理')->sole();
        $seeder = new PortfolioLinksLauncherSeeder(
            deletedLinkKeys: [$linkToDelete->link_key],
            deletedLinksLauncherKeys: [$launcher->links_launcher_key],
        );
        $seeder->run();

        $this->assertSoftDeleted($launcher);
        $this->assertSoftDeleted($linkToDelete);
        $this->assertDatabaseHas('links', [
            'id' => $linkToDelete->getKey(),
            'link_key' => $linkToDelete->link_key,
            'owner_links_launcher_key' => $launcher->links_launcher_key,
        ]);
        $this->assertDatabaseHas('links', [
            'id' => $linkToKeep->getKey(),
            'link_key' => $linkToKeep->link_key,
            'owner_links_launcher_key' => $launcher->links_launcher_key,
            'deleted_at' => null,
        ]);
        $this->assertDatabaseCount('links_launchers', 1);
        $this->assertDatabaseCount('links', 9);
        $previousState = $this->linkState($launcher);
        $previousLauncherUpdate = $launcher->refresh()->getRawOriginal('updated_at');
        $previousLauncherDeletion = $launcher->getRawOriginal('deleted_at');

        $this->travel(1)->hour();
        try {
            $seeder->run();
        } finally {
            $this->travelBack();
        }

        $this->assertSame($previousState, $this->linkState($launcher));
        $this->assertSame($previousLauncherUpdate, $launcher->refresh()->getRawOriginal('updated_at'));
        $this->assertSame($previousLauncherDeletion, $launcher->getRawOriginal('deleted_at'));
    }

    public function test_reseeding_does_not_republish_a_hidden_or_deleted_mimamori_inari_link(): void
    {
        $this->seed(PortfolioLinksLauncherSeeder::class);

        $this->assertDatabaseHas('links', ['link_key' => self::MIMAMORI_INARI_LINK_KEY, 'is_visible' => true]);
        $launcher = LinksLauncher::query()->where('links_launcher_key', PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY)->sole();
        $link = $launcher->links()->where('link_key', self::MIMAMORI_INARI_LINK_KEY)->sole();
        $link->update(['is_visible' => false]);
        $hiddenState = $this->linkState($launcher);

        $this->travel(1)->hour();
        try {
            $this->seed(PortfolioLinksLauncherSeeder::class);
            $this->assertSame($hiddenState, $this->linkState($launcher));

            $link->delete();
            $deletedState = $this->linkState($launcher);
            $this->travel(1)->hour();

            $this->seed(PortfolioLinksLauncherSeeder::class);
            $this->assertSame($deletedState, $this->linkState($launcher));
        } finally {
            $this->travelBack();
        }

        $this->assertSoftDeleted($link);
    }

    /** @return array<string, array{id: int, updatedAt: string, deletedAt: ?string, visible: bool}> */
    private function linkState(LinksLauncher $launcher): array
    {
        return $launcher->links()
            ->withTrashed()
            ->orderBy('link_key')
            ->get()
            ->mapWithKeys(fn (Link $link): array => [
                $link->link_key => [
                    'id' => $link->getKey(),
                    'updatedAt' => $link->getRawOriginal('updated_at'),
                    'deletedAt' => $link->getRawOriginal('deleted_at'),
                    'visible' => $link->is_visible,
                ],
            ])
            ->all();
    }
}
