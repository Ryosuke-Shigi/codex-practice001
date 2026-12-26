<?php

namespace Tests\Feature;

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

    public function test_follow_the_rendered_links_and_restore_each_selection_without_portfolio_data(): void
    {
        DB::enableQueryLog();
        $entry = $this->page('/', 'Top')['enterUrl'];
        $this->assertSame($entry, $this->page('/materials/service-guides/first', 'Top')['enterUrl']);
        $businesses = $this->page($entry, 'Launcher');
        $this->assertSame('carousel', $businesses['linksLauncher']['initialPresentation']);
        $this->assertSame('/', $businesses['navigation']['topUrl']);
        $this->assertCount(1, $businesses['linkList']['links']);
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

    public function test_zoom_routes_keep_their_returns_and_only_outbound_introductions_fade(): void
    {
        $top = $this->page('/', 'Top');
        $entry = $top['enterUrl'];
        $business = $this->page($entry, 'Launcher');
        $list = $business['linkList']['links'][0]['destinationUrl'];
        $services = $this->page($list, 'Launcher');
        $intro = $this->page($services['linkList']['links'][0]['destinationUrl'], 'Introduction');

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
        }
        $this->assertTrue($services['transitionTargets'][$entry]['reverse']);
        $this->assertNull($intro['pageTransition']);
        $this->assertArrayNotHasKey('transitionTargets', $intro);

        $first = array_key_first($introductions);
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
        $url = $business['linkList']['links'][0]['destinationUrl'];
        $list = $this->page($url, 'Launcher');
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
