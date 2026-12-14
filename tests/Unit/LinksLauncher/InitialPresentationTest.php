<?php

namespace Tests\Unit\LinksLauncher;

use App\Actions\LinksLauncher\Queries\ShowLinksLauncherAction;
use App\DTO\LinksLauncher\InitialPresentationDTO;
use App\DTO\LinksLauncher\LinksLauncherSnapshotDTO;
use App\DTO\LinksLauncher\ShowLinksLauncherInputDTO;
use App\Enums\LinksLauncher\Presentation;
use App\Repositories\LinksLauncher\ConfigInitialPresentationRepository;
use App\Repositories\LinksLauncher\InitialPresentationRepositoryInterface;
use App\Repositories\LinksLauncher\LinksLauncherRepositoryInterface;
use App\Repositories\LinksLauncher\SelectedInitialPresentationRepository;
use Illuminate\Config\Repository;
use Illuminate\Contracts\Config\Repository as Config;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class InitialPresentationTest extends TestCase
{
    public function test_only_the_selected_repository_is_called_even_when_it_returns_null(): void
    {
        $config = $this->createMock(InitialPresentationRepositoryInterface::class);
        $database = $this->createMock(InitialPresentationRepositoryInterface::class);
        $config->expects($this->once())->method('find')->with('first')->willReturn(new InitialPresentationDTO('single'));
        $database->expects($this->once())->method('find')->with('second')->willReturn(new InitialPresentationDTO(null));
        $repository = new SelectedInitialPresentationRepository($config, $database, ['second']);

        $this->assertSame('single', $repository->find('first')->presentationId);
        $this->assertNull($repository->find('second')->presentationId);
    }

    public function test_config_returns_the_candidate_without_applying_a_default(): void
    {
        $repository = new ConfigInitialPresentationRepository(new Repository([
            'links_launcher' => ['initial_presentations' => [
                'first' => 'single',
                'second' => null,
                'third' => 'unknown',
            ]],
        ]));

        $this->assertSame('single', $repository->find('first')->presentationId);
        $this->assertNull($repository->find('second')->presentationId);
        $this->assertNull($repository->find('missing')->presentationId);
        $this->assertSame('unknown', $repository->find('third')->presentationId);
    }

    public function test_config_failure_is_not_a_missing_setting(): void
    {
        $config = $this->createMock(Config::class);
        $config->expects($this->once())->method('get')->willThrowException(new RuntimeException('read failed'));

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('read failed');
        (new ConfigInitialPresentationRepository($config))->find('first');
    }

    public static function candidates(): array
    {
        return [
            ['single', 'single'],
            ['carousel', 'carousel'],
            [null, 'carousel'],
            ['unknown', 'carousel'],
            ['', 'carousel'],
        ];
    }

    #[DataProvider('candidates')]
    public function test_public_empty_launcher_resolves_once(?string $id, string $expected): void
    {
        $launchers = $this->createStub(LinksLauncherRepositoryInterface::class);
        $launchers->method('find')->willReturn(new LinksLauncherSnapshotDTO('first', null, null, false));
        $launchers->method('findVisibleLinks')->willReturn([]);
        $settings = $this->createMock(InitialPresentationRepositoryInterface::class);
        $settings->expects($this->once())->method('find')->with('first')->willReturn(new InitialPresentationDTO($id));

        $result = (new ShowLinksLauncherAction($launchers, $settings))
            ->execute(new ShowLinksLauncherInputDTO('first', null));

        $this->assertSame(Presentation::from($expected), $result->initialPresentation);
    }

    public function test_missing_and_unpublished_launchers_do_not_read_settings(): void
    {
        $launchers = $this->createStub(LinksLauncherRepositoryInterface::class);
        $launchers->method('find')->willReturn(null, new LinksLauncherSnapshotDTO('hidden', null, null, true));
        $settings = $this->createMock(InitialPresentationRepositoryInterface::class);
        $settings->expects($this->never())->method('find');
        $action = new ShowLinksLauncherAction($launchers, $settings);

        foreach (['missing', 'hidden'] as $key) {
            $result = $action->execute(new ShowLinksLauncherInputDTO($key, null));
            $this->assertNull($result->initialPresentation);
        }
    }
}
