<?php

$businesses = '1ccc7da2-ddda-4de1-ab89-16bf348dc183';
$realEstate = '7cd2055a-a03c-4b94-b6c0-9d4b28742d6c';

return [
    'host' => 'lumilab.ada-works.dev',
    'entry' => $businesses,
    // 遷移先のUUIDに紐付く支点（画面に対する百分率）と試作倍率。復路は同じ設定を逆再生する。
    'transitions' => [
        $businesses => ['effect' => 'zoom-fade', 'x' => 50, 'y' => 73, 'scale' => 1.18, 'arrival' => 'expand'],
        $realEstate => ['effect' => 'zoom-fade', 'x' => 50, 'y' => 50, 'scale' => 1.26, 'arrival' => 'expand'],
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
                'fa325cbe-cd38-4c5d-a514-d37fdedc3309' => [
                    'title' => '任意売却（個人再生・企業再生）',
                    'color' => '#f4c568',
                    'body' => '個人の方と企業の方に向けた任意売却のご案内です。',
                ],
                'a70163d4-429c-4473-8208-acda3e1107f8' => [
                    'title' => '買取再販・リフォーム',
                    'color' => '#94d4a6',
                    'body' => '不動産の買取からリフォーム、再販売までの流れをご紹介します。',
                ],
                'dcbaa7e5-285c-4f2b-b297-ee2d6c35140b' => [
                    'title' => '事業者向け仲介（BtoB）',
                    'color' => '#95cef8',
                    'body' => '事業者の方に向けた不動産仲介のご案内です。',
                ],
                'd9923e58-736c-42d7-bcef-ece7e453364d' => [
                    'title' => '法人向けCRE戦略',
                    'color' => '#c6acee',
                    'body' => '企業が保有する不動産を事業にどう生かすかを考えます。',
                ],
                'f78bc29d-f438-40a8-bbbc-0e50b957d5fe' => [
                    'title' => 'サポート・活用支援',
                    'color' => '#f8aaa6',
                    'body' => '不動産の活用についてのサポートをご紹介します。',
                ],
            ],
        ],
    ],
];
