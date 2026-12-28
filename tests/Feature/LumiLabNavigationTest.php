<?php

namespace Tests\Feature;

use App\Http\Middleware\LinksPageNavigation;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

final class LumiLabNavigationTest extends TestCase
{
    private const HOST = 'https://lumilab.ada-works.dev';

    protected function setUp(): void
    {
        parent::setUp();
        config(['inertia.pages.paths' => [resource_path('js/Pages')]]);
        $this->withoutVite();
    }

    /** @return array<string, mixed> */
    private function page(string $path, string $component): array
    {
        $this->assertStringStartsWith('/', $path);
        $response = $this->get(self::HOST.$path)->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('LumiLab/'.$component));

        return $response->viewData('page')['props'];
    }

    public function test_developing_businesses_can_be_selected_but_have_no_page_or_transition(): void
    {
        $entry = $this->page('/', 'Top')['enterUrl'];
        $page = $this->page($entry, 'Launcher');
        $links = $page['linkList']['links'];
        $this->assertSame($links[0]['linkKey'], $page['selectedLinkKey']);
        $this->assertSame(['Lightbulb', 'Leaf'], array_column(array_column(array_slice($links, 1), 'displayValues'), 'lucideIconName'));
        foreach (array_slice($links, 1) as $link) {
            $key = $link['linkKey'];
            $this->assertNull($link['destinationUrl']);
            $this->assertSame('開発中', $link['displayValues']['description']);
            $this->assertSame($key, $this->page($entry.'?selectedLinkKey='.$key, 'Launcher')['selectedLinkKey']);
            $this->assertArrayNotHasKey('/introductions/'.$key, $page['transitionTargets']);
            $this->get(self::HOST.'/introductions/'.$key)->assertNotFound();
        }
    }

    public function test_follow_the_rendered_links_and_restore_each_selection_without_portfolio_data(): void
    {
        DB::enableQueryLog();
        $entry = $this->page('/', 'Top')['enterUrl'];
        $this->assertSame($entry, $this->page('/materials/service-guides/first', 'Top')['enterUrl']);
        $businesses = $this->page($entry, 'Launcher');
        $this->assertSame('carousel', $businesses['linksLauncher']['initialPresentation']);
        $this->assertSame('/', $businesses['navigation']['topUrl']);
        $this->assertCount(3, $businesses['linkList']['links']);
        $business = $businesses['linkList']['links'][0];
        $this->assertSame('不動産コーディネーション', $business['displayValues']['title']);
        $path = $business['destinationUrl'];
        $services = $this->page($path, 'Launcher');
        $this->assertSame($entry, $services['navigation']['parentUrl']);
        $this->assertSame('不動産コーディネーション', $services['linksLauncher']['title']);
        $links = $services['linkList']['links'];
        $this->assertSame([
            '任意売却（個人再生・企業再生）',
            '買取再販・リフォーム',
            '事業者向け仲介（BtoB）',
            '法人向けCRE戦略',
            'サポート・活用支援',
        ], array_column(array_column($links, 'displayValues'), 'title'));

        foreach ($links as $link) {
            $detail = $this->page($link['destinationUrl'], 'Introduction');
            $this->assertSame($link['displayValues']['title'], $detail['title']);
            $this->assertNotEmpty($detail['body']);
            $this->assertSame('/', $detail['navigation']['topUrl']);
            $back = $detail['navigation']['parentUrl'];
            $this->assertSame($path.'?selectedLinkKey='.$link['linkKey'], $back);
            $this->assertSame($link['linkKey'], $this->page($back, 'Launcher')['selectedLinkKey']);
        }
        foreach (['invalid', $business['linkKey']] as $invalid) {
            $this->assertSame($links[0]['linkKey'], $this->page($path.'?selectedLinkKey='.$invalid, 'Launcher')['selectedLinkKey']);
        }
        $this->assertSame([], DB::getQueryLog());
    }

    public function test_zoom_routes_keep_their_returns_and_introductions_fade_in_both_directions(): void
    {
        $top = $this->page('/', 'Top');
        $entry = $top['enterUrl'];
        $business = $this->page($entry, 'Launcher');
        $list = $business['linkList']['links'][0]['destinationUrl'];
        $services = $this->page($list, 'Launcher');

        $this->assertTrue($top['pageTransition']['enabled']);
        $this->assertSame([$entry], array_keys($top['transitionTargets']));
        $this->assertSame('zoom-fade', $top['transitionTargets'][$entry]['effect']);
        $this->assertSame('expand', $top['transitionTargets'][$entry]['arrival']);
        $this->assertSame('expand', $business['transitionTargets'][$list]['arrival']);
        $this->assertNotSame($top['transitionTargets'][$entry]['y'], $business['transitionTargets'][$list]['y']);
        $this->assertTrue($business['transitionTargets']['/']['reverse']);
        $this->assertSame(['/materials/service-guides/first'], $business['navigation']['topAliases']);
        $this->assertTrue($business['transitionTargets']['/materials/service-guides/first']['reverse']);
        $introductions = array_column($services['linkList']['links'], 'destinationUrl', 'linkKey');
        $this->assertCount(5, $introductions);
        $this->assertSame([$entry, ...array_values($introductions)], array_keys($services['transitionTargets']));
        foreach ($introductions as $url) {
            $this->assertSame(['effect' => 'fade'], $services['transitionTargets'][$url]);
            $intro = $this->page($url, 'Introduction');
            $this->assertTrue($intro['pageTransition']['enabled']);
            $this->assertSame([$list => ['reverse' => true, 'effect' => 'fade']], $intro['transitionTargets']);
        }
        $this->assertTrue($services['transitionTargets'][$entry]['reverse']);

        $first = array_key_first($introductions);
        config(["lumilab.returns.$first" => null]);
        $this->assertNull($this->page($introductions[$first], 'Introduction')['pageTransition']);
        $this->assertSame(['effect' => 'fade'], $this->page($list, 'Launcher')['transitionTargets'][$introductions[$first]]);
        $slide = ['effect' => 'slide', 'duration' => 420];
        config(["lumilab.returns.$first" => $slide]);
        $this->assertSame([$list => ['reverse' => true] + $slide], $this->page($introductions[$first], 'Introduction')['transitionTargets']);
        config(["lumilab.transitions.$first" => null]);
        $mixed = $this->page($list, 'Launcher');
        $this->assertArrayNotHasKey($introductions[$first], $mixed['transitionTargets']);
        $this->assertSame(['effect' => 'fade'], $mixed['transitionTargets'][$introductions[array_key_last($introductions)]]);
        $this->assertSame($services['linkList'], $mixed['linkList']);

        config(['lumilab.transitions' => []]);
        $this->assertNull($this->page('/', 'Top')['pageTransition']);
        $this->assertNull($this->page($entry, 'Launcher')['pageTransition']);
        $this->assertNull($this->page($list, 'Launcher')['pageTransition']);
    }

    public function test_navigation_is_opted_into_at_the_source_route_and_can_be_removed(): void
    {
        $this->withoutMiddleware(LinksPageNavigation::class);
        $top = $this->page('/', 'Top');
        $this->assertNull($top['pageTransition']);
        $this->assertArrayNotHasKey('transitionTargets', $top);
        $this->assertNull($this->page($top['enterUrl'], 'Launcher')['pageTransition']);
    }

    public function test_route_settings_are_local_and_keep_direction_separate_from_history(): void
    {
        $entry = config('lumilab.entry');
        $slide = ['effect' => 'slide', 'duration' => 420];
        config(["lumilab.transitions.$entry" => $slide]);
        $alias = '/materials/service-guides/first';
        $top = $this->page($alias, 'Top');
        $this->assertSame([$top['enterUrl'] => $slide], $top['transitionTargets']);
        $business = $this->page($top['enterUrl'], 'Launcher');
        $this->assertSame(['reverse' => true] + $slide, $business['transitionTargets'][$alias]);
        $this->assertSame($business['transitionTargets'][$alias], $business['transitionTargets']['/']);

        $effect = ['effect' => 'pickup-zoom-out', 'x' => 20, 'y' => 80, 'scale' => 1.4];
        config(["lumilab.transitions.$entry" => $effect]);
        $this->assertSame($effect, $this->page('/', 'Top')['transitionTargets'][$top['enterUrl']]);
        config(['lumilab.transitions' => 'invalid']);
        $this->assertNull($this->page('/', 'Top')['pageTransition']);
        config(['lumilab.transitions' => [$entry => 'fade']]);
        $this->assertNull($this->page('/', 'Top')['pageTransition']);
    }

    public function test_presentation_and_display_settings_are_local_to_the_guide(): void
    {
        $key = config('lumilab.entry');
        config([
            "lumilab.launchers.$key.presentation" => 'single',
            'lumilab.display.background' => '#123456',
            'lumilab.display.content' => 'icon',
        ]);
        $entry = $this->page('/', 'Top')['enterUrl'];
        $launcher = $this->page($entry, 'Launcher');
        $this->assertSame('single', $launcher['linksLauncher']['initialPresentation']);
        $display = $launcher['linkList']['links'][0]['displayValues'];
        $this->assertSame('#123456', $display['backgroundColor']);
        $this->assertSame('icon', $display['button']['content']);
    }

    public function test_ordered_presentation_is_local_and_switching_it_keeps_routes_and_selection(): void
    {
        $entry = $this->page('/', 'Top')['enterUrl'];
        $business = $this->page($entry, 'Launcher');
        $this->assertNull($business['linksLauncher']['fixedPresentation']);
        $this->assertFalse($business['linksLauncher']['showPresentationSwitch']);
        $this->assertTrue($business['linksLauncher']['showTopLink']);
        $url = $business['linkList']['links'][0]['destinationUrl'];
        $list = $this->page($url, 'Launcher');
        $this->assertFalse($list['linksLauncher']['showTopLink']);
        $this->assertTrue($list['linksLauncher']['showPresentationSwitch']);
        $this->assertSame('ordered-list', $list['linksLauncher']['fixedPresentation']);
        $key = $list['linksLauncher']['linksLauncherKey'];
        $selected = $list['linkList']['links'][2]['linkKey'];

        config(["lumilab.launchers.$key.presentation" => 'single']);
        $other = $this->page($url.'?selectedLinkKey='.$selected, 'Launcher');
        $this->assertNull($other['linksLauncher']['fixedPresentation']);
        $this->assertSame('single', $other['linksLauncher']['initialPresentation']);
        $this->assertSame($list['linkList'], $other['linkList']);
        $this->assertSame($selected, $other['selectedLinkKey']);
        $this->assertSame($list['transitionTargets'], $other['transitionTargets']);
    }

    public function test_each_scene_and_service_has_its_own_available_web_artwork(): void
    {
        $top = $this->page('/', 'Top');
        $this->assertSame('すべての人に最幸の選択肢を', $top['tagline']);
        $this->assertStringContainsString($top['tagline'], file_get_contents(public_path('images/lumilab/top/tagline.svg')));
        $entry = $this->page($top['enterUrl'], 'Launcher');
        $business = $entry['linkList']['links'][0];
        $this->assertSame('icon', $business['displayValues']['button']['content']);
        $list = $this->page($business['destinationUrl'], 'Launcher');
        foreach (['meadow' => [1672, 941], 'portrait' => [934, 1684]] as $key => $size) {
            $this->assertNotSame($top['scene'][$key], $entry['scene'][$key]);
            foreach ([$top, $entry] as $page) {
                $this->assertSame($size, array_slice(getimagesize(public_path($page['scene'][$key])), 0, 2));
            }
        }
        $this->assertArrayNotHasKey('gate', $entry['scene']);
        $this->assertSame(['heading', 'city'], array_keys($list['scene']));
        $paths = [$top['scene'], $entry['scene'], $list['scene'], $business['displayValues']['iconImageSource']];
        foreach ($list['linkList']['links'] as $link) {
            $paths[] = $this->page($link['destinationUrl'], 'Introduction')['illustration'];
        }
        array_walk_recursive($paths, function (string $path) {
            $this->assertStringStartsWith('/images/lumilab/', $path);
            $this->assertFileExists(public_path($path));
        });
    }

    public function test_published_guide_keeps_the_source_classification_and_omits_comparison_figures(): void
    {
        $entry = $this->page('/', 'Top')['enterUrl'];
        $path = $this->page($entry, 'Launcher')['linkList']['links'][0]['destinationUrl'];
        $links = $this->page($path, 'Launcher')['linkList']['links'];
        $images = [];
        $counts = [[0, 0, 0, 0, 0], [3, 3], [3, 3, 3], [3, 3, 2], [3]];
        foreach ($links as $index => $link) {
            $detail = $this->page($link['destinationUrl'], 'Introduction');
            $sections = $detail['sections'];
            $items = array_column($sections, 'items');
            $this->assertSame('#fffdf6', $detail['pageTransition']['color']);
            foreach ($sections as $section) {
                $this->assertFileExists(public_path($section['image']));
                $this->assertNotEmpty($section['feature']);
                $images[] = $section['image'];
            }
            $this->assertSame($counts[$index], array_map('count', $items));
            $this->assertSameSize($sections, array_unique(array_column($sections, 'heading')));
            $labels = array_merge(...$items);
            $this->assertSameSize($labels, array_unique($labels));
            if ($index === 0) {
                $this->assertDoesNotMatchRegularExpression('/競売|[0-9０-９]|円|[〇一二三四五六七八九十]割|%|％/u', $detail['body'].implode(array_column($sections, 'feature')));
            }
            if ($index === 1) {
                $this->assertContains('現代モダンクラシック仕様改修', $labels);
            }
        }
        $this->assertCount(14, array_unique($images));
    }

    public function test_each_screen_only_receives_its_own_artwork_and_introduction(): void
    {
        $entry = config('lumilab.entry');
        $business = array_key_first(config("lumilab.launchers.$entry.links"));
        $list = config("lumilab.launchers.$entry.links.$business.launcher");
        $first = array_key_first(config("lumilab.launchers.$list.links"));
        $sections = [['heading' => '分類', 'feature' => '説明', 'image' => '/row.webp', 'items' => ['項目A', '項目B']]];
        config([
            'lumilab.scenes.top' => ['meadow' => '/meadow.png', 'portrait' => '/hill.png'],
            "lumilab.scenes.$entry" => ['portrait' => '/grove.png', 'gate' => ['frame' => '/frame.png']],
            "lumilab.launchers.$entry.links.$business.icon" => '/house.png',
            "lumilab.launchers.$entry.links.$business.content" => 'icon',
            "lumilab.launchers.$list.links.$first.sections" => $sections,
            "lumilab.launchers.$list.links.$first.illustration" => '/detail.png',
        ]);

        $top = $this->page('/', 'Top');
        $this->assertSame(['meadow' => '/meadow.png', 'portrait' => '/hill.png'], $top['scene']);
        $this->assertSame($top['scene'], $this->page('/materials/service-guides/first', 'Top')['scene']);
        $businesses = $this->page($top['enterUrl'], 'Launcher');
        $this->assertSame(['portrait' => '/grove.png', 'gate' => ['frame' => '/frame.png']], $businesses['scene']);
        $door = $businesses['linkList']['links'][0];
        $this->assertSame('/house.png', $door['displayValues']['iconImageSource']);
        $links = $this->page($door['destinationUrl'], 'Launcher')['linkList']['links'];
        $this->assertArrayNotHasKey('sections', $links[0]);
        $detail = $this->page($links[0]['destinationUrl'], 'Introduction');
        $this->assertSame($sections, $detail['sections']);
        $this->assertSame('/detail.png', $detail['illustration']);
        $this->assertArrayNotHasKey('scene', $detail);
        $this->assertNotSame($sections, $this->page($links[1]['destinationUrl'], 'Introduction')['sections']);
    }

    public function test_unknown_paths_and_cross_host_requests_stay_isolated(): void
    {
        $entry = $this->page('/', 'Top')['enterUrl'];
        foreach (['launchers', 'introductions'] as $group) {
            foreach (['bad', 'c5a8cbde-b4e8-46a2-a512-aa51fc127699'] as $unknown) {
                $this->get(self::HOST.'/'.$group.'/'.$unknown)->assertNotFound();
            }
        }
        $this->get('https://ada-works.dev'.$entry)->assertNotFound();
        $this->get('https://other.test'.$entry)->assertNotFound();
    }
}
