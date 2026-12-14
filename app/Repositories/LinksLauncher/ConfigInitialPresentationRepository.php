<?php

namespace App\Repositories\LinksLauncher;

use App\DTO\LinksLauncher\InitialPresentationDTO;
use Illuminate\Contracts\Config\Repository as Config;

final readonly class ConfigInitialPresentationRepository implements InitialPresentationRepositoryInterface
{
    public function __construct(private Config $config) {}

    public function find(string $linksLauncherKey): InitialPresentationDTO
    {
        $id = $this->config->get('links_launcher.initial_presentations.'.$linksLauncherKey);

        return new InitialPresentationDTO(is_string($id) ? $id : null);
    }
}
