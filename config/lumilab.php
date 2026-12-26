<?php

$businesses = '1ccc7da2-ddda-4de1-ab89-16bf348dc183';
$realEstate = '7cd2055a-a03c-4b94-b6c0-9d4b28742d6c';
$voluntarySale = 'fa325cbe-cd38-4c5d-a514-d37fdedc3309';
$resaleRenovation = 'a70163d4-429c-4473-8208-acda3e1107f8';
$businessBrokerage = 'dcbaa7e5-285c-4f2b-b297-ee2d6c35140b';
$corporateRealEstate = 'd9923e58-736c-42d7-bcef-ece7e453364d';
$propertySupport = 'f78bc29d-f438-40a8-bbbc-0e50b957d5fe';

return [
    'host' => 'lumilab.ada-works.dev',
    'entry' => $businesses,
    // 一覧はLauncher UUID、紹介はLink UUIDで演出を選ぶ。拡縮の支点はアプリのルート要素に対する百分率。
    // fade / slide は覆い、pickup-zoom-in / pickup-zoom-out は x・y・scale で実画面を動かす。
    // duration は片道の各アニメーション時間（ms）。zoom-fade は既存の往復表現を維持する。
    'transitions' => [
        $businesses => ['effect' => 'zoom-fade', 'x' => 50, 'y' => 73, 'scale' => 1.18, 'arrival' => 'expand'],
        $realEstate => ['effect' => 'zoom-fade', 'x' => 50, 'y' => 50, 'scale' => 1.26, 'arrival' => 'expand'],
        $voluntarySale => ['effect' => 'fade'],
        $resaleRenovation => ['effect' => 'fade'],
        $businessBrokerage => ['effect' => 'fade'],
        $corporateRealEstate => ['effect' => 'fade'],
        $propertySupport => ['effect' => 'fade'],
    ],
    // 紹介から一覧へ戻る演出は、紹介を開くときと独立して選択する。
    'returns' => [
        $voluntarySale => ['effect' => 'fade'],
        $resaleRenovation => ['effect' => 'fade'],
        $businessBrokerage => ['effect' => 'fade'],
        $corporateRealEstate => ['effect' => 'fade'],
        $propertySupport => ['effect' => 'fade'],
    ],
    'display' => [
        'background' => '#183c32',
        'content' => 'text',
    ],

    // 配列の順が表示順。並べ替えてもURLと選択中のUUIDは変えない。
    'launchers' => [
        $businesses => [
            'title' => '事業を選ぶ',
            'presentation' => 'carousel',
            'links' => [
                '12b833d4-b80f-4930-890b-8c0110092b52' => [
                    'title' => '不動産コーディネーション',
                    'color' => '#f4c568',
                    'launcher' => $realEstate,
                ],
            ],
        ],
        $realEstate => [
            'title' => '不動産コーディネーション',
            'presentation' => 'ordered-list',
            'links' => [
                $voluntarySale => [
                    'title' => '任意売却（個人再生・企業再生）',
                    'color' => '#f4c568',
                    'body' => '個人の方と企業の方に向けた任意売却のご案内です。',
                ],
                $resaleRenovation => [
                    'title' => '買取再販・リフォーム',
                    'color' => '#94d4a6',
                    'body' => '不動産の買取からリフォーム、再販売までの流れをご紹介します。',
                ],
                $businessBrokerage => [
                    'title' => '事業者向け仲介（BtoB）',
                    'color' => '#95cef8',
                    'body' => '事業者の方に向けた不動産仲介のご案内です。',
                ],
                $corporateRealEstate => [
                    'title' => '法人向けCRE戦略',
                    'color' => '#c6acee',
                    'body' => '企業が保有する不動産を事業にどう生かすかを考えます。',
                ],
                $propertySupport => [
                    'title' => 'サポート・活用支援',
                    'color' => '#f8aaa6',
                    'body' => '不動産の活用についてのサポートをご紹介します。',
                ],
            ],
        ],
    ],
];
