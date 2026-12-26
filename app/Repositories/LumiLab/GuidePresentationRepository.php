<?php

namespace App\Repositories\LumiLab;

use App\DTO\LinksLauncher\InitialPresentationDTO;
use App\Repositories\LinksLauncher\InitialPresentationRepositoryInterface;
use Illuminate\Contracts\Config\Repository as Config;

final readonly class GuidePresentationRepository implements InitialPresentationRepositoryInterface
{
    public function __construct(private Config $config) {}

    public function find(string $linksLauncherKey): InitialPresentationDTO
    {
        return new InitialPresentationDTO($this->config->get('lumilab.launchers.'.$linksLauncherKey.'.presentation'));
    }
}
