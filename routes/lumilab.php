<?php

use App\Http\Controllers\LumiLab\ServiceGuideTopController;
use Illuminate\Support\Facades\Route;

Route::domain(config('lumilab.host'))->name('lumilab.')->group(function () {
    Route::get('/', ServiceGuideTopController::class)->name('top');
    Route::get('/materials/service-guides/first', ServiceGuideTopController::class)
        ->name('materials.service-guides.first');

    // ホスト指定のないPortfolioルートへ流さない。
    Route::any('/{path}', static fn () => abort(404))->where('path', '.*');
});
