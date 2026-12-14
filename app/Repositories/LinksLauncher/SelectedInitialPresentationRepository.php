<?php

namespace App\Repositories\LinksLauncher;

use App\DTO\LinksLauncher\InitialPresentationDTO;

final readonly class SelectedInitialPresentationRepository implements InitialPresentationRepositoryInterface
{
    /** @param list<string> $databaseKeys */
    public function __construct(
        private InitialPresentationRepositoryInterface $config,
        private InitialPresentationRepositoryInterface $database,
        private array $databaseKeys,
    ) {}

    public function find(string $linksLauncherKey): InitialPresentationDTO
    {
        $repository = in_array($linksLauncherKey, $this->databaseKeys, true) ? $this->database : $this->config;

        return $repository->find($linksLauncherKey);
    }
}
