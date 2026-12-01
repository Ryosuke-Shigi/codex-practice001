<?php

namespace App\Http\Controllers\MimamoriInari;

use App\Responders\MimamoriInari\MimamoriInariResponder;
use Carbon\CarbonImmutable;
use Illuminate\Config\Repository;
use Inertia\Response;

final readonly class ShowMimamoriInariController
{
    public function __construct(
        private MimamoriInariResponder $responder,
        private Repository $config,
    ) {}

    public function __invoke(): Response
    {
        return $this->responder->input(
            CarbonImmutable::today('Asia/Tokyo'),
            $this->config->integer('mimamori_inari.max_age_years'),
        );
    }
}
