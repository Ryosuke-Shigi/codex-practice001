<?php

namespace App\Http\Controllers\MimamoriInari;

use App\Actions\MimamoriInari\Queries\GenerateMilestonesAction;
use App\Http\Requests\MimamoriInari\GenerateMilestonesRequest;
use App\Responders\MimamoriInari\MimamoriInariResponder;
use Inertia\Response;

final readonly class GenerateMilestonesController
{
    public function __construct(
        private GenerateMilestonesAction $generate,
        private MimamoriInariResponder $responder,
    ) {}

    public function __invoke(GenerateMilestonesRequest $request): Response
    {
        return $this->responder->result(($this->generate)($request->toInputDTO()));
    }
}
