<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Response;

/** 見守り稲荷へのクエリ文字列が共通セッションや生成URLへ渡る前に処理します。 */
final class MimamoriInariRequestPrivacy
{
    public function handle(Request $request, Closure $next): Response
    {
        $hasQuery = $request->query->all() !== [] || $request->server->get('QUERY_STRING', '') !== '';

        if (($request->isMethod('GET') || $request->isMethod('HEAD')) && $hasQuery) {
            $response = new RedirectResponse('/mimamori-inari', 303);
        } else {
            if ($request->isMethod('POST')) {
                // CSRF検証と入力解決は、クエリを除いた同じリクエストで続行します。
                $request->query->replace([]);
                $request->server->remove('QUERY_STRING');
            }

            $response = $next($request);
        }

        $response->headers->set('Cache-Control', 'private, no-store');
        $response->headers->set('Referrer-Policy', 'no-referrer');

        return $response;
    }
}
