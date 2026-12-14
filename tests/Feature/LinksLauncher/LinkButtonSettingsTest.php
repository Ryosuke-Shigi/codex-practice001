<?php

namespace Tests\Feature\LinksLauncher;

use App\Enums\LinksLauncher\ButtonContent;
use App\Enums\LinksLauncher\ButtonShape;
use App\Models\Link;
use App\Models\LinkPage;
use App\Models\LinksLauncher;
use App\Repositories\LinksLauncher\LinksLauncherRepository;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

final class LinkButtonSettingsTest extends TestCase
{
    private Migration $settings;

    protected function setUp(): void
    {
        parent::setUp();

        config(['database.connections.link_button_test' => [
            'driver' => 'sqlite',
            'database' => ':memory:',
            'foreign_key_constraints' => true,
        ]]);
        DB::setDefaultConnection('link_button_test');
        Schema::clearResolvedInstance('db.schema');
        (require database_path('migrations/2026_11_23_000000_create_links_lanchar_tables.php'))->up();
        $this->settings = require database_path('migrations/2026_12_14_000001_create_link_button_settings_table.php');
    }

    public function test_settings_belong_to_one_link_and_preserve_existing_data_on_rollback(): void
    {
        $link = $this->link(LinksLauncher::query()->create());
        $this->settings->up();
        $this->assertDatabaseCount('link_button_settings', 0);
        DB::table('link_button_settings')->insert(['link_key' => $link->link_key]);
        $this->settings->down();
        $this->assertFalse(Schema::hasTable('link_button_settings'));
        $this->assertDatabaseHas('links', ['link_key' => $link->link_key, 'owner_links_launcher_key' => $link->owner_links_launcher_key]);
        $this->settings->up();
        DB::table('link_button_settings')->insert(['link_key' => $link->link_key]);
        $link->delete();
        $this->assertDatabaseCount('link_button_settings', 1);
        $link->forceDelete();
        $this->assertDatabaseCount('link_button_settings', 0);
    }

    public function test_settings_reject_an_unknown_link(): void
    {
        $this->settings->up();
        $this->expectException(QueryException::class);
        DB::table('link_button_settings')->insert(['link_key' => (string) Str::uuid()]);
    }

    public function test_settings_reject_a_second_row_for_the_same_link(): void
    {
        $this->settings->up();
        $row = ['link_key' => $this->link(LinksLauncher::query()->create())->link_key];
        DB::table('link_button_settings')->insert($row);
        $this->expectException(QueryException::class);
        DB::table('link_button_settings')->insert($row);
    }

    public function test_settings_are_loaded_once_for_only_the_visible_links_in_order(): void
    {
        $this->settings->up();
        $owner = LinksLauncher::query()->create();
        $first = $this->link($owner, 1);
        $second = $this->link($owner, 2);
        $third = $this->link($owner, 3);
        $hidden = $this->link($owner);
        $hidden->update(['is_visible' => false]);
        $deleted = $this->link($owner);
        $deleted->delete();
        $other = $this->link(LinksLauncher::query()->create());
        foreach ([$second, $hidden, $deleted, $other] as $link) {
            DB::table('link_button_settings')->insert([
                'link_key' => $link->link_key,
                'shape' => 'square',
                'content_type' => 'both',
                'forward_effect_id' => 'fade',
                'return_effect_id' => 'alternate',
            ]);
        }
        DB::table('link_button_settings')->insert(['link_key' => $first->link_key, 'shape' => 'unknown', 'content_type' => 'text']);
        DB::enableQueryLog();
        $links = (new LinksLauncherRepository)->findVisibleLinks($owner->links_launcher_key);
        $queries = $this->settingsQueries();
        $this->assertCount(1, $queries);
        $keys = [$first->link_key, $second->link_key, $third->link_key];
        $this->assertEqualsCanonicalizing($keys, $queries[0]['bindings']);
        $this->assertSame($keys, array_column($links, 'linkKey'));
        $this->assertNull($links[0]->button->shape);
        $this->assertSame(ButtonContent::Text, $links[0]->button->content);
        $this->assertNull($links[0]->button->forwardEffectId);
        $this->assertSame(ButtonShape::Square, $links[1]->button->shape);
        $this->assertSame(ButtonContent::Both, $links[1]->button->content);
        $this->assertSame('fade', $links[1]->button->forwardEffectId);
        $this->assertSame('alternate', $links[1]->button->returnEffectId);
        $this->assertNull($links[2]->button);
    }

    public function test_an_image_link_with_an_explicit_sphere_gets_its_color_without_exposing_raw_settings(): void
    {
        $this->settings->up();
        $owner = LinksLauncher::query()->create();
        $link = $this->link($owner);
        $link->update(['selection_image_reference' => '/image.svg', 'sphere_color' => '#123456']);
        DB::table('link_button_settings')->insert([
            'link_key' => $link->link_key,
            'shape' => 'sphere',
            'content_type' => 'unknown',
            'return_effect_id' => 'unregistered-effect',
        ]);

        $loaded = (new LinksLauncherRepository)->findVisibleLinks($owner->links_launcher_key)[0];
        $this->assertSame(ButtonShape::Sphere, $loaded->button->shape);
        $this->assertNull($loaded->button->content);
        $this->get('/links-launchers/'.$owner->links_launcher_key)
            ->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->where('linkList.links.0.displayValues.sphereColor', '#123456')
                ->etc())
            ->assertDontSee('unregistered-effect');
    }

    public function test_shape_alone_keeps_the_selection_image_and_its_poster(): void
    {
        $this->settings->up();
        $owner = LinksLauncher::query()->create();
        $link = $this->link($owner);
        $link->update([
            'title' => '作品紹介',
            'selection_image_reference' => '/image.svg',
            'selection_image_poster_reference' => '/still.png',
            'icon_image_reference' => '/icon.svg',
        ]);
        DB::table('link_button_settings')->insert(['link_key' => $link->link_key, 'shape' => 'square']);

        $this->get('/links-launchers/'.$owner->links_launcher_key)->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->where('linkList.links.0.displayValues.button.shape', 'square')
                ->where('linkList.links.0.displayValues.button.content', null)
                ->where('linkList.links.0.displayValues.button.label', '作品紹介')
                ->where('linkList.links.0.displayValues.selectionImageSource', '/image.svg')
                ->where('linkList.links.0.displayValues.selectionImagePosterSource', '/still.png')
                ->where('linkList.links.0.displayValues.iconImageSource', null)
                ->etc());
    }

    public function test_button_label_is_independent_of_the_title_and_blank_labels_use_the_title(): void
    {
        $this->settings->up();
        $owner = LinksLauncher::query()->create();
        $link = $this->link($owner);
        $link->update([
            'title' => '作品紹介',
            'selection_image_reference' => '/image.svg',
            'icon_image_reference' => '/icon.svg',
        ]);
        foreach (['ENTER', null, '', '  ', '　', '0'] as $label) {
            DB::table('link_button_settings')->updateOrInsert(['link_key' => $link->link_key], [
                'shape' => 'none',
                'content_type' => 'text',
                'button_label' => $label,
            ]);
            $expected = in_array($label, ['ENTER', '0'], true) ? $label : '作品紹介';
            $this->get('/links-launchers/'.$owner->links_launcher_key)->assertOk()
                ->assertInertia(fn (Assert $props) => $props
                    ->where('linkList.links.0.displayValues.title', '作品紹介')
                    ->where('linkList.links.0.displayValues.button.label', $expected)
                    ->where('linkList.links.0.displayValues.button.shape', 'none')
                    ->where('linkList.links.0.displayValues.button.content', 'text')
                    ->where('linkList.links.0.displayValues.selectionImageSource', null)
                    ->where('linkList.links.0.displayValues.iconImageSource', null)
                    ->where('linkList.links.0.displayValues.lucideIconName', null)
                    ->etc());
        }
    }

    public function test_explicit_icon_content_uses_icon_assets_and_keeps_unconfigured_props_compatible(): void
    {
        $this->settings->up();
        $owner = LinksLauncher::query()->create();
        $link = $this->link($owner, 1);
        $link->update(['selection_image_reference' => '/image.svg', 'icon_image_reference' => '/icon.svg']);
        $this->link($owner, 2);
        DB::table('link_button_settings')->insert(['link_key' => $link->link_key, 'content_type' => 'both']);

        $this->get('/links-launchers/'.$owner->links_launcher_key)->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->where('linkList.links.0.displayValues.button.content', 'both')
                ->where('linkList.links.0.displayValues.button.label', fn (string $label) => str_starts_with($label, 'NO_NAME：'))
                ->where('linkList.links.0.displayValues.iconImageSource', '/icon.svg')
                ->where('linkList.links.0.displayValues.selectionImageSource', null)
                ->where('linkList.links.0.displayValues.sphereColor', fn ($color) => is_string($color))
                ->missing('linkList.links.1.displayValues.button')
                ->etc());
    }

    public function test_only_registered_directional_effects_are_exposed_without_changing_the_page_or_button(): void
    {
        $this->settings->up();
        $owner = LinksLauncher::query()->create();
        foreach (['fade', 'unknown', null] as $index => $effect) {
            $link = $this->link($owner, $index);
            $link->update(['destination_links_launcher_key' => LinksLauncher::query()->create()->links_launcher_key]);
            DB::table('link_button_settings')->insert([
                'link_key' => $link->link_key,
                'forward_effect_id' => $effect,
                'return_effect_id' => $index === 1 ? 'fade' : 'private-return-effect',
            ]);
        }

        $pageLink = $this->link($owner, 3);
        $pageLink->update(['destination_page_id' => LinkPage::query()->create(['url' => '/'])->getKey()]);
        DB::table('link_button_settings')->insert(['link_key' => $pageLink->link_key, 'return_effect_id' => 'fade']);

        $this->get('/links-launchers/'.$owner->links_launcher_key.'?forwardEffect=fade')
            ->assertOk()
            ->assertInertia(fn (Assert $props) => $props
                ->where('pageTransition', null)
                ->where('linkList.links.0.forwardEffect', 'fade')
                ->missing('linkList.links.0.displayValues.button')
                ->missing('linkList.links.0.returnEffect')
                ->missing('linkList.links.1.forwardEffect')
                ->where('linkList.links.1.returnEffect', 'fade')
                ->missing('linkList.links.2.forwardEffect')
                ->has('linkList.links.3')
                ->missing('linkList.links.3.returnEffect')
                ->etc())
            ->assertDontSee('private-return-effect');
    }

    public function test_settings_match_the_parent_uuid_when_the_database_ignores_case(): void
    {
        $owner = LinksLauncher::query()->create();
        $link = Link::query()->create([
            'link_key' => 'abcdefab-1234-4567-8123-abcdefabcdef',
            'owner_links_launcher_key' => $owner->links_launcher_key,
        ]);
        // SQLiteで設定側の照合だけを大文字小文字を区別しない条件にする。
        DB::statement('CREATE TEMP TABLE link_button_settings (
            link_key TEXT COLLATE NOCASE PRIMARY KEY, shape TEXT, content_type TEXT, button_label TEXT,
            forward_effect_id TEXT, return_effect_id TEXT
        )');
        DB::table('link_button_settings')->insert(['link_key' => strtoupper($link->link_key), 'shape' => 'card']);

        $loaded = (new LinksLauncherRepository)->findVisibleLinks($owner->links_launcher_key)[0];
        $this->assertSame(ButtonShape::Card, $loaded->button?->shape);
    }

    public function test_empty_launcher_needs_no_settings_query(): void
    {
        $owner = LinksLauncher::query()->create();
        DB::enableQueryLog();
        $this->assertSame([], (new LinksLauncherRepository)->findVisibleLinks($owner->links_launcher_key));
        $this->assertSame([], $this->settingsQueries());
    }

    private function link(LinksLauncher $owner, ?int $priority = null): Link
    {
        return Link::query()->create(['owner_links_launcher_key' => $owner->links_launcher_key, 'priority' => $priority]);
    }

    private function settingsQueries(): array
    {
        return array_values(array_filter(DB::getQueryLog(), static fn (array $query): bool => str_contains($query['query'], 'link_button_settings')));
    }
}
