<?php

namespace Tests\Feature\MimamoriInari;

use App\Models\Link;
use App\Models\LinkPage;
use App\Models\LinksLauncher;
use App\Support\Portfolio\PortfolioLinksLauncherDefinition;
use Closure;
use Database\Seeders\MimamoriInariPortfolioLinkSeeder;
use Exception;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class MimamoriInariPortfolioLinkSeederTest extends TestCase
{
    private const CONNECTION = 'mimamori_inari_portfolio_link_seed_test';

    private const PROJECT_ID = 'mimamori-inari';

    protected function setUp(): void
    {
        parent::setUp();

        config(['database.connections.'.self::CONNECTION => [
            'driver' => 'sqlite',
            'database' => ':memory:',
            'foreign_key_constraints' => true,
        ]]);
        DB::setDefaultConnection(self::CONNECTION);
        Schema::clearResolvedInstance('db.schema');

        $connection = DB::connection(self::CONNECTION);
        $this->assertSame('sqlite', $connection->getDriverName());
        $this->assertSame(':memory:', $connection->getDatabaseName());

        $migration = require database_path('migrations/2026_11_23_000000_create_links_lanchar_tables.php');
        $migration->up();
    }

    public function test_it_appends_only_the_new_page_and_link_and_reseeds_without_writes(): void
    {
        $this->travelTo(now()->startOfSecond());
        try {
            $launcher = $this->createExistingPortfolio();
            $launcher->update(['title' => '運用中の一覧', 'description' => '既存の説明']);
            $this->oldLink('dance-shorts-radar')->update(['priority' => -1]);
            $this->oldLink('lumilab')->update(['is_visible' => false, 'priority' => null]);
            $deletedLink = $this->oldLink('event-card-calendar');
            $deletedLink->update(['priority' => null]);
            $deletedLink->delete();

            $otherLauncher = $this->createOtherLauncher();
            $otherLauncher->links()->create(['title' => '別の一覧の作品', 'priority' => null]);

            $before = $this->snapshot();
            $beforeVisibleKeys = $this->visibleLinkKeys($launcher);
            $this->assertCount(6, $beforeVisibleKeys);
            $this->assertSame($this->oldLink('dance-shorts-radar')->link_key, $beforeVisibleKeys[0]);

            (new MimamoriInariPortfolioLinkSeeder)->run();

            $after = $this->snapshot();
            foreach ($before as $table => $rows) {
                $this->assertSame($rows, array_intersect_key($after[$table], $rows), $table);
            }
            $this->assertCount(count($before['links_launchers']), $after['links_launchers']);
            $this->assertCount(count($before['link_pages']) + 1, $after['link_pages']);
            $this->assertCount(count($before['links']) + 1, $after['links']);

            $page = LinkPage::query()->where('url', $this->targetUrl())->sole();
            $this->assertSame($this->targetUrl(), $page->url);
            $this->assertSame(now()->toDateTimeString(), $page->getRawOriginal('created_at'));
            $this->assertSame(now()->toDateTimeString(), $page->getRawOriginal('updated_at'));

            $link = Link::withTrashed()->where('link_key', $this->targetDefinition()['link_key'])->sole();
            foreach ($this->expectedLinkAttributes($page) as $field => $expected) {
                $this->assertSame($expected, $link->getAttribute($field), $field);
            }
            $this->assertNull($link->getRawOriginal('deleted_at'));
            $this->assertSame(now()->toDateTimeString(), $link->getRawOriginal('created_at'));
            $this->assertSame(now()->toDateTimeString(), $link->getRawOriginal('updated_at'));
            $this->assertSame([...$beforeVisibleKeys, $link->link_key], $this->visibleLinkKeys($launcher));

            $this->travel(1)->hour();
            (new MimamoriInariPortfolioLinkSeeder)->run();
            $this->assertSame($after, $this->snapshot());
        } finally {
            $this->travelBack();
        }
    }

    public function test_it_rejects_a_missing_portfolio_launcher_without_changes(): void
    {
        $this->assertRejectedWithoutChanges();
    }

    #[DataProvider('unsafeFreshStates')]
    public function test_it_rejects_unsafe_first_registration_without_changes(Closure $change): void
    {
        $launcher = $this->createExistingPortfolio();
        $change($this, $launcher);

        $this->assertRejectedWithoutChanges();
    }

    public static function unsafeFreshStates(): iterable
    {
        yield 'deleted launcher' => [static fn (self $test, LinksLauncher $launcher) => $launcher->delete()];
        yield 'missing old link' => [static fn (self $test) => $test->oldLink('lumilab')->forceDelete()];
        yield 'old link moved to another launcher' => [
            static fn (self $test) => $test->oldLink('lumilab')->update([
                'owner_links_launcher_key' => $test->createOtherLauncher()->links_launcher_key,
            ]),
        ];
        yield 'orphan target URL' => [static fn (self $test) => $test->createTargetPage()];
        yield 'duplicate target URL' => [static function (self $test): void {
            $test->createTargetPage();
            $test->createTargetPage();
        }];
        yield 'target URL already used by a different link' => [
            static fn (self $test) => $test->oldLink('lumilab')->update([
                'destination_page_id' => $test->createTargetPage()->getKey(),
            ]),
        ];
        yield 'visible link without priority' => [
            static fn (self $test) => $test->oldLink('lumilab')->update(['priority' => null]),
        ];
        yield 'visible link at new priority' => [
            static fn (self $test) => $test->oldLink('lumilab')->update(['priority' => 9]),
        ];
        yield 'visible link beyond new priority' => [
            static fn (self $test) => $test->oldLink('lumilab')->update(['priority' => 10]),
        ];
        yield 'visible links tied on both ordering values' => [static function (self $test): void {
            $first = $test->oldLink('api-discovery-hub');
            DB::table('links')->where('id', $test->oldLink('dance-shorts-radar')->getKey())->update([
                'priority' => $first->priority,
                'updated_at' => $first->getRawOriginal('updated_at'),
            ]);
        }];
    }

    #[DataProvider('conflictingExistingStates')]
    public function test_it_rejects_a_conflicting_existing_new_link_without_changes(Closure $change): void
    {
        $this->createExistingPortfolio();
        $page = $this->createTargetPage();
        $link = Link::query()->create($this->expectedLinkAttributes($page));
        $change($this, $link, $page);

        $this->assertRejectedWithoutChanges();
    }

    public static function conflictingExistingStates(): iterable
    {
        yield 'new key owned by another launcher' => [
            static fn (self $test, Link $link) => $link->update([
                'owner_links_launcher_key' => $test->createOtherLauncher()->links_launcher_key,
            ]),
        ];
        yield 'new key soft deleted' => [static fn (self $test, Link $link) => $link->delete()];
        yield 'new link unpublished' => [
            static fn (self $test, Link $link) => $link->update(['is_visible' => false]),
        ];
        yield 'new link priority changed' => [
            static fn (self $test, Link $link) => $link->update(['priority' => 8]),
        ];
        yield 'new link title changed' => [
            static fn (self $test, Link $link) => $link->update(['title' => '運用中の別タイトル']),
        ];
        yield 'new link asset changed' => [
            static fn (self $test, Link $link) => $link->update([
                'selection_image_poster_reference' => '/images/test-alternative-poster.svg',
            ]),
        ];
        yield 'unset background effect changed' => [
            static fn (self $test, Link $link) => $link->update(['background_effect_name' => 'aquaParticles']),
        ];
        yield 'unset background entrance animation changed' => [
            static fn (self $test, Link $link) => $link->update(['background_image_entrance_animation_name' => 'fade-in']),
        ];
        yield 'new link points to a launcher instead of a page' => [
            static fn (self $test, Link $link) => $link->update([
                'destination_links_launcher_key' => $test->createOtherLauncher()->links_launcher_key,
                'destination_page_id' => null,
            ]),
        ];
        yield 'new link has no destination' => [
            static fn (self $test, Link $link) => $link->update(['destination_page_id' => null]),
        ];
        yield 'page URL differs in case' => [
            static fn (self $test, Link $link, LinkPage $page) => $page->update(['url' => '/Mimamori-Inari']),
        ];
        yield 'another page uses the same target URL' => [static fn (self $test) => $test->createTargetPage()];
        yield 'another hidden link shares the target page' => [
            static fn (self $test, Link $link, LinkPage $page) => $test->createOtherLauncher()->links()->create([
                'title' => '同じページを参照する別の作品',
                'destination_page_id' => $page->getKey(),
                'is_visible' => false,
            ]),
        ];
    }

    public function test_it_rolls_back_the_new_page_when_inserting_the_new_link_fails(): void
    {
        $this->createExistingPortfolio();
        DB::unprepared(<<<'SQL'
            CREATE TRIGGER reject_new_portfolio_link
            BEFORE INSERT ON links
            WHEN EXISTS (
                SELECT 1 FROM link_pages
                WHERE id = NEW.destination_page_id AND url = '/mimamori-inari'
            )
            BEGIN
                SELECT RAISE(ABORT, 'test rejection after creating the new page');
            END
            SQL);

        $seeder = new MimamoriInariPortfolioLinkSeeder;
        $before = $this->snapshot();
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('test rejection after creating the new page');
        try {
            $seeder->run();
        } finally {
            $this->assertSame($before, $this->snapshot());
        }
    }

    private function createExistingPortfolio(): LinksLauncher
    {
        $launcher = LinksLauncher::query()->create([
            'links_launcher_key' => PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY,
        ]);
        $oldDefinitions = array_diff_key(PortfolioLinksLauncherDefinition::links(), [self::PROJECT_ID => true]);
        $this->assertCount(8, $oldDefinitions);

        $priority = 0;
        foreach ($oldDefinitions as $projectId => $definition) {
            $page = LinkPage::query()->create(['url' => PortfolioLinksLauncherDefinition::destinationUrlForProject($projectId)]);
            $link = $launcher->links()->create([
                ...$definition,
                'destination_page_id' => $page->getKey(),
                'priority' => ++$priority,
            ]);
            if ($priority <= 4) {
                $link->update([
                    'selection_image_reference' => '/images/test-custom/'.$projectId.'/selection.svg',
                    'selection_image_poster_reference' => '/images/test-custom/'.$projectId.'/poster.svg',
                ]);
            }
        }

        return $launcher;
    }

    private function oldLink(string $projectId): Link
    {
        return Link::query()->where('link_key', PortfolioLinksLauncherDefinition::linkKeyForProject($projectId))->sole();
    }

    private function createOtherLauncher(): LinksLauncher
    {
        return LinksLauncher::query()->create(['title' => '別の一覧']);
    }

    /** @return array<string, string> */
    private function targetDefinition(): array
    {
        return PortfolioLinksLauncherDefinition::links()[self::PROJECT_ID];
    }

    private function targetUrl(): string
    {
        $url = PortfolioLinksLauncherDefinition::destinationUrlForProject(self::PROJECT_ID);
        $this->assertSame('/mimamori-inari', $url);

        return $url;
    }

    private function createTargetPage(): LinkPage
    {
        return LinkPage::query()->create(['url' => $this->targetUrl()]);
    }

    /** @return array<string, mixed> */
    private function expectedLinkAttributes(LinkPage $page): array
    {
        return [
            ...$this->targetDefinition(),
            'owner_links_launcher_key' => PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY,
            'destination_links_launcher_key' => null,
            'destination_page_id' => $page->getKey(),
            'priority' => 9,
            'is_visible' => true,
            'background_image_entrance_animation_name' => null,
            'background_effect_name' => null,
        ];
    }

    /** @return list<string> */
    private function visibleLinkKeys(LinksLauncher $launcher): array
    {
        return $launcher->links()
            ->where('is_visible', true)
            ->orderBy('priority')
            ->orderByDesc('updated_at')
            ->pluck('link_key')
            ->all();
    }

    /** @return array<string, array<int, array<string, mixed>>> */
    private function snapshot(): array
    {
        $state = [];
        foreach (['links_launchers', 'link_pages', 'links'] as $table) {
            $state[$table] = DB::table($table)->orderBy('id')->get()
                ->mapWithKeys(static fn (object $row): array => [$row->id => (array) $row])
                ->all();
        }

        return $state;
    }

    private function assertRejectedWithoutChanges(): void
    {
        $seeder = new MimamoriInariPortfolioLinkSeeder;
        $before = $this->snapshot();
        $this->expectException(Exception::class);
        try {
            $seeder->run();
        } finally {
            $this->assertSame($before, $this->snapshot());
        }
    }
}
