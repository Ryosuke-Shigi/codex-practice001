<?php

namespace App\Http\Middleware;

use App\Responders\PageTransition\PageTransitionResponder;
use App\Support\PageTransition\PageTransitionCommon;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

final readonly class PageTransitionMiddleware
{
    public function __construct(private PageTransitionResponder $responder) {}

    public function handle(Request $request, Closure $next): Response
    {
        // render前に登録し、利用側が指定する設定はtoResponse時に読み取ります。
        Inertia::share('pageTransition', Inertia::always(
            fn (): ?array => ($this->responder)(PageTransitionCommon::read($request)),
        ));

        return $next($request);
    }
}
