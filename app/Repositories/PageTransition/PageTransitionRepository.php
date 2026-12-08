<?php

namespace App\Repositories\PageTransition;

use Illuminate\Contracts\Config\Repository as ConfigRepository;

/** 遷移の既定設定とパターン定義をConfigから取得します。 */
final readonly class PageTransitionRepository
{
    public function __construct(private ConfigRepository $config) {}

    /**
     * @return array{enabled: bool, in_pattern: int, out_pattern: int, color: string, image: ?string}
     */
    public function defaults(): array
    {
        return $this->config->get('page_transition.defaults');
    }

    /**
     * @return array<int, string>
     */
    public function inPatterns(): array
    {
        return $this->config->get('page_transition.in_patterns');
    }

    /**
     * @return array<int, string>
     */
    public function outPatterns(): array
    {
        return $this->config->get('page_transition.out_patterns');
    }
}
