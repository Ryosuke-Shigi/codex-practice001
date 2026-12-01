<?php

namespace Database\Seeders;

use App\Models\Link;
use App\Models\LinkPage;
use App\Models\LinksLauncher;
use App\Support\Portfolio\PortfolioLinksLauncherDefinition;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * 既存の作品と行き先を保全したまま、みまもりイナリだけを登録する。
 */
final class MimamoriInariPortfolioLinkSeeder extends Seeder
{
    private const PROJECT_ID = 'mimamori-inari';

    private const PRIORITY = 9;

    public function run(): void
    {
        $definitions = PortfolioLinksLauncherDefinition::links();
        $definition = $definitions[self::PROJECT_ID] ?? null;
        $url = PortfolioLinksLauncherDefinition::destinationUrlForProject(self::PROJECT_ID);
        if ($definition === null || $url === null || count($definitions) !== self::PRIORITY) {
            throw new LogicException('みまもりイナリを登録する作品定義が揃っていません。');
        }

        $launcherKey = PortfolioLinksLauncherDefinition::LINKS_LAUNCHER_KEY;
        $existingKeys = array_column(array_diff_key($definitions, [self::PROJECT_ID => true]), 'link_key');
        $attributes = [
            'background_image_entrance_animation_name' => null,
            'background_effect_name' => null,
            ...$definition,
            'owner_links_launcher_key' => $launcherKey,
            'destination_links_launcher_key' => null,
            'priority' => self::PRIORITY,
            'is_visible' => true,
        ];

        DB::transaction(function () use ($launcherKey, $existingKeys, $attributes, $url): void {
            // 初期定義を投入するSeederと同じ一覧行を先にロックする。
            $launcher = LinksLauncher::withTrashed()
                ->where('links_launcher_key', $launcherKey)
                ->lockForUpdate()
                ->first();
            if ($launcher === null || $launcher->trashed() || $launcher->links_launcher_key !== $launcherKey) {
                throw new LogicException('登録先のポートフォリオ一覧が有効ではありません。');
            }

            $this->assertExistingLinks($launcherKey, $existingKeys);

            $link = Link::withTrashed()->where('link_key', $attributes['link_key'])->first();
            $pages = LinkPage::query()->where('url', $url)->limit(2)->get();

            if ($link !== null) {
                $page = $pages->sole();
                if ($page->url !== $url || $link->trashed()
                    || Link::withTrashed()->where('destination_page_id', $page->getKey())->whereKeyNot($link->getKey())->exists()) {
                    throw new LogicException('既存のみまもりイナリの行き先または公開状態が登録条件と一致しません。');
                }

                $this->assertRegisteredLink($link, [...$attributes, 'destination_page_id' => $page->getKey()]);

                return;
            }

            if ($pages->isNotEmpty()) {
                throw new LogicException('みまもりイナリの行き先URLは既に登録されています。');
            }

            $this->assertCanAppend($launcher);

            $page = LinkPage::query()->create(['url' => $url]);
            Link::query()->create([...$attributes, 'destination_page_id' => $page->getKey()]);
        });
    }

    /** @param list<string> $expectedKeys */
    private function assertExistingLinks(string $launcherKey, array $expectedKeys): void
    {
        $links = Link::withTrashed()
            ->whereIn('link_key', $expectedKeys)
            ->get(['link_key', 'owner_links_launcher_key']);

        $actualKeys = [];
        foreach ($links as $link) {
            if ($link->owner_links_launcher_key !== $launcherKey) {
                throw new LogicException('既存作品の所属がポートフォリオ一覧と一致しません。');
            }
            $actualKeys[] = $link->link_key;
        }
        sort($expectedKeys);
        sort($actualKeys);
        if ($actualKeys !== $expectedKeys) {
            throw new LogicException('ポートフォリオ一覧の既存作品が揃っていません。');
        }
    }

    /** @param array<string, bool|int|string|null> $expected */
    private function assertRegisteredLink(Link $link, array $expected): void
    {
        // 公開一覧の検索条件が使う真の値と、DBドライバー間の表現差を合わせる。
        if (! in_array($link->getRawOriginal('is_visible'), [true, 1, '1'], true)) {
            throw new LogicException('登録済みのみまもりイナリが公開されていません。');
        }
        foreach ($expected as $column => $value) {
            if ($link->getAttribute($column) !== $value) {
                throw new LogicException('登録済みのみまもりイナリの内容が作品定義と一致しません。');
            }
        }
    }

    private function assertCanAppend(LinksLauncher $launcher): void
    {
        $seen = [];
        foreach ($launcher->links()->where('is_visible', true)->get(['priority', 'updated_at']) as $link) {
            $priority = $link->priority;
            $updatedAt = $link->getRawOriginal('updated_at');
            if ($priority === null || $priority >= self::PRIORITY || isset($seen[$priority][$updatedAt])) {
                throw new LogicException('既存の作品順を保ったまま末尾に追加できません。');
            }
            $seen[$priority][$updatedAt] = true;
        }
    }
}
