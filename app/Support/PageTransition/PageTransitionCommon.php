<?php

namespace App\Support\PageTransition;

use App\DTO\PageTransition\PageTransitionDTO;
use Illuminate\Http\Request;

/** 利用側の設定をリクエスト単位で保持し、Inertiaの共有Propsへ受け渡します。 */
final class PageTransitionCommon
{
    private const ATTRIBUTE = self::class;

    public static function configure(Request $request, PageTransitionDTO $configuration): void
    {
        $request->attributes->set(self::ATTRIBUTE, $configuration);
    }

    public static function read(Request $request): ?PageTransitionDTO
    {
        $configuration = $request->attributes->get(self::ATTRIBUTE);

        return $configuration instanceof PageTransitionDTO ? $configuration : null;
    }
}
