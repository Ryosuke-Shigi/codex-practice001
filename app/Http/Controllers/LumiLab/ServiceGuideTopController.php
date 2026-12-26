<?php

namespace App\Http\Controllers\LumiLab;

use App\Responders\LumiLab\GuideResponder;
use Inertia\Response;

final class ServiceGuideTopController
{
    public function __invoke(GuideResponder $responder): Response
    {
        return $responder->top();
    }
}
