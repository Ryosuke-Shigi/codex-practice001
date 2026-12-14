<?php

namespace App\Repositories\LinksLauncher;

use App\DTO\LinksLauncher\InitialPresentationDTO;
use Illuminate\Support\Facades\DB;

final class DatabaseInitialPresentationRepository implements InitialPresentationRepositoryInterface
{
    public function find(string $linksLauncherKey): InitialPresentationDTO
    {
        $id = DB::table('links_launcher_initial_presentations')
            ->where('links_launcher_key', $linksLauncherKey)
            ->value('presentation_id');

        return new InitialPresentationDTO($id);
    }
}
