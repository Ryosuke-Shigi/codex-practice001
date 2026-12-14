<?php

namespace App\DTO\LinksLauncher;

use App\Enums\LinksLauncher\Presentation;

/**
 * 公開中の結果だけに本体と所属Linkの値を含めます。
 */
final readonly class ShowLinksLauncherResultDTO
{
    /**
     * @param  list<LinkSnapshotDTO>  $links
     */
    public function __construct(
        public LinksLauncherReadStatus $status,
        public ?LinksLauncherSnapshotDTO $linksLauncher = null,
        public array $links = [],
        public ?string $selectedLinkKey = null,
        public ?Presentation $initialPresentation = null,
    ) {}
}
