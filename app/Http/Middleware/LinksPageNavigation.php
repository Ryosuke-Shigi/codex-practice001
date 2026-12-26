<?php

namespace App\Http\Middleware;

use App\Support\PageTransition\PageTransitionCommon;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** 出発ルートが選んだ演出定義を、このリクエストのURL解決にだけ渡す。 */
final class LinksPageNavigation
{
    public function handle(Request $request, Closure $next, string $configKey): Response
    {
        $effects = config($configKey);
        PageTransitionCommon::setEffects($request, is_array($effects) ? $effects : []);

        return $next($request);
    }
}
