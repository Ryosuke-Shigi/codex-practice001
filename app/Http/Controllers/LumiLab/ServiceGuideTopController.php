<?php

namespace App\Http\Controllers\LumiLab;

use Inertia\Response;
use Inertia\ResponseFactory;

final class ServiceGuideTopController
{
    public function __invoke(ResponseFactory $inertia): Response
    {
        $page = clone $inertia;
        $page->setRootView('lumilab.app');

        return $page->render('LumiLab/Top');
    }
}
