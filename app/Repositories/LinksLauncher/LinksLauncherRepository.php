<?php

namespace App\Repositories\LinksLauncher;

use App\DTO\LinksLauncher\ButtonSettingsDTO;
use App\DTO\LinksLauncher\LinksLauncherSnapshotDTO;
use App\DTO\LinksLauncher\LinkSnapshotDTO;
use App\Enums\LinksLauncher\ButtonContent;
use App\Enums\LinksLauncher\ButtonShape;
use App\Models\Link;
use App\Models\LinksLauncher;
use Illuminate\Support\Facades\DB;

final class LinksLauncherRepository implements LinksLauncherRepositoryInterface
{
    public function find(string $linksLauncherKey): ?LinksLauncherSnapshotDTO
    {
        $launcher = LinksLauncher::withTrashed()
            ->where('links_launcher_key', $linksLauncherKey)
            ->first();

        return $launcher === null ? null : new LinksLauncherSnapshotDTO(
            linksLauncherKey: $launcher->links_launcher_key,
            title: $launcher->title,
            description: $launcher->description,
            deleted: $launcher->trashed(),
        );
    }

    public function findVisibleLinks(string $linksLauncherKey): array
    {
        $links = Link::query()
            ->where('owner_links_launcher_key', $linksLauncherKey)
            ->where('is_visible', true)
            ->with(['destinationLinksLauncher:links_launcher_key', 'destinationPage:id,url'])
            // SQLiteとMySQLで未指定の優先度を末尾にそろえる。
            ->orderByRaw('CASE WHEN priority IS NULL THEN 1 ELSE 0 END')
            ->orderBy('priority')
            ->orderByDesc('updated_at')
            ->get();

        $buttons = $this->findButtonSettings($links->pluck('link_key')->all());

        return $links
            ->map(static fn (Link $link): LinkSnapshotDTO => new LinkSnapshotDTO(
                linkKey: $link->link_key,
                title: $link->title,
                description: $link->description,
                selectionImageReference: $link->selection_image_reference,
                selectionImagePosterReference: $link->selection_image_poster_reference,
                sphereColor: $link->sphere_color,
                iconImageReference: $link->icon_image_reference,
                lucideIconName: $link->lucide_icon_name,
                backgroundColor: $link->background_color,
                backgroundImageReference: $link->background_image_reference,
                backgroundImagePosterReference: $link->background_image_poster_reference,
                backgroundImageEntranceAnimationName: $link->background_image_entrance_animation_name,
                backgroundEffectName: $link->background_effect_name,
                destinationLinksLauncherKey: $link->destinationLinksLauncher?->links_launcher_key,
                destinationPageUrl: $link->destinationPage?->url,
                updatedAt: $link->updated_at->toDateTimeImmutable(),
                button: $buttons[$link->link_key] ?? null,
            ))
            ->all();
    }

    /**
     * @param  list<string>  $keys
     * @return array<string, ButtonSettingsDTO>
     */
    private function findButtonSettings(array $keys): array
    {
        if ($keys === []) {
            return [];
        }

        // DBの照合順序でUUIDの大小文字が同一視されても、配列には親と同じ表記を使う。
        $rows = DB::table('link_button_settings as settings')
            ->join('links', 'settings.link_key', '=', 'links.link_key')
            ->whereIn('links.link_key', $keys)
            ->get(['links.link_key', 'settings.shape', 'settings.content_type', 'settings.button_label', 'settings.forward_effect_id', 'settings.return_effect_id']);

        $buttons = [];
        foreach ($rows as $row) {
            $buttons[$row->link_key] = new ButtonSettingsDTO(
                shape: ButtonShape::tryFrom($row->shape ?? ''),
                content: ButtonContent::tryFrom($row->content_type ?? ''),
                forwardEffectId: $row->forward_effect_id,
                returnEffectId: $row->return_effect_id,
                label: $row->button_label,
            );
        }

        return $buttons;
    }
}
