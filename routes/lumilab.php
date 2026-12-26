<?php

use App\Http\Controllers\LumiLab\GuideController;
use App\Http\Controllers\LumiLab\ServiceGuideTopController;
use App\Http\Middleware\LinksPageNavigation;
use Illuminate\Support\Facades\Route;

Route::domain(config('lumilab.host'))->name('lumilab.')->group(function () {
    Route::middleware(LinksPageNavigation::class.':lumilab.transitions')->group(function () {
        Route::get('/', ServiceGuideTopController::class)->name('top');
        Route::get('/materials/service-guides/first', ServiceGuideTopController::class)
            ->name('materials.service-guides.first');

        Route::get('/launchers/{launcherKey}', [GuideController::class, 'launcher'])
            ->whereUuid('launcherKey')->name('launcher');
    });

    Route::get('/introductions/{linkKey}', [GuideController::class, 'introduction'])
        ->middleware(LinksPageNavigation::class.':lumilab.returns')
        ->whereUuid('linkKey')->name('introduction');

    // ホスト指定のないPortfolioルートへ流さない。
    Route::any('/{path}', static fn () => abort(404))->where('path', '.*');
});
