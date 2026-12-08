<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\MimamoriInariRequestPrivacy;
use App\Http\Middleware\PageTransitionMiddleware;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Session\Middleware\StartSession;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withCommands()
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->prependToPriorityList(StartSession::class, MimamoriInariRequestPrivacy::class);
        $middleware->web(append: [
            HandleInertiaRequests::class,
            PageTransitionMiddleware::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
