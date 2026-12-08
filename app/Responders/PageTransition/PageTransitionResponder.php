<?php

namespace App\Responders\PageTransition;

use App\DTO\PageTransition\PageTransitionDTO;
use App\Repositories\PageTransition\PageTransitionRepository;

/** 個別設定と既定値からInertiaで配信する遷移設定を構築します。 */
final readonly class PageTransitionResponder
{
    public function __construct(private PageTransitionRepository $repository) {}

    /**
     * OFFを明示的なnullにし、同一Pageのpartial reloadでも旧設定を残さないようにします。
     *
     * @return array{enabled: true, in_pattern: int, out_pattern: int, color: string, image: ?string}|null
     */
    public function __invoke(?PageTransitionDTO $configuration): ?array
    {
        if ($configuration === null || ! $configuration->enabled) {
            return null;
        }

        $defaults = $this->repository->defaults();

        return [
            'enabled' => true,
            'in_pattern' => $this->resolvePattern($configuration->inPattern, $defaults['in_pattern'], $this->repository->inPatterns()),
            'out_pattern' => $this->resolvePattern($configuration->outPattern, $defaults['out_pattern'], $this->repository->outPatterns()),
            'color' => $this->opaqueColor($configuration->color) ?? $defaults['color'],
            'image' => $this->imageSource($configuration->image ?? $defaults['image']),
        ];
    }

    /**
     * @param  array<int, string>  $patterns
     */
    private function resolvePattern(?int $pattern, int $default, array $patterns): int
    {
        return $pattern !== null && isset($patterns[$pattern]) ? $pattern : $default;
    }

    private function opaqueColor(?string $color): ?string
    {
        // 画像の透過や読み込み失敗時も下の画面を完全に覆えるよう、不透明な色を使います。
        return $color !== null && preg_match('/^#[0-9a-f]{6}$/iD', $color) ? $color : null;
    }

    private function imageSource(?string $image): ?string
    {
        if ($image === null || preg_match('/[\x00-\x20\x7f]/', $image) || str_contains($image, '\\')) {
            return null;
        }

        if (str_starts_with($image, '/')) {
            return str_starts_with($image, '//') ? null : $image;
        }

        return preg_match('/^https?:\/\//i', $image) && filter_var($image, FILTER_VALIDATE_URL) !== false ? $image : null;
    }
}
