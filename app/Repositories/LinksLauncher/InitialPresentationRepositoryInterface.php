<?php

namespace App\Repositories\LinksLauncher;

use App\DTO\LinksLauncher\InitialPresentationDTO;

interface InitialPresentationRepositoryInterface
{
    /** 未設定はDTOのnullで表し、取得例外は呼び出し元へ伝えます。 */
    public function find(string $linksLauncherKey): InitialPresentationDTO;
}
