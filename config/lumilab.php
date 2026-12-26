<?php

$businesses = '1ccc7da2-ddda-4de1-ab89-16bf348dc183';
$realEstate = '7cd2055a-a03c-4b94-b6c0-9d4b28742d6c';
$voluntarySale = 'fa325cbe-cd38-4c5d-a514-d37fdedc3309';
$resaleRenovation = 'a70163d4-429c-4473-8208-acda3e1107f8';
$businessBrokerage = 'dcbaa7e5-285c-4f2b-b297-ee2d6c35140b';
$corporateRealEstate = 'd9923e58-736c-42d7-bcef-ece7e453364d';
$propertySupport = 'f78bc29d-f438-40a8-bbbc-0e50b957d5fe';

$meadow = [
    'sky' => '/images/lumilab/meadow/sky.webp',
    'meadow' => '/images/lumilab/meadow/path-landscape.webp',
    'portrait' => '/images/lumilab/meadow/path-portrait.webp',
    'flowers' => '/images/lumilab/meadow/flowers.webp',
];

return [
    'tagline' => '全ての人に最幸の選択肢を',
    'scenes' => [
        'top' => $meadow,
        $businesses => $meadow + [
            'gate' => [
                'inside' => '/images/lumilab/entrance/gate/inside.webp',
                'frame' => '/images/lumilab/entrance/gate/frame.webp',
                // 同じ意匠を左右に配置。片側だけを差し替えることもできる。
                'left' => '/images/lumilab/entrance/gate/door.webp',
                'right' => '/images/lumilab/entrance/gate/door.webp',
            ],
        ],
        $realEstate => [
            'city' => '/images/lumilab/services/town.webp',
            'portrait' => '/images/lumilab/services/town-portrait.webp',
        ],
    ],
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
                    'content' => 'icon',
                    'icon' => '/images/lumilab/entrance/icons/house-key.webp',
                    'description' => '任意売却から相続・空き家のご相談まで',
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
                    'illustration' => '/images/lumilab/introductions/voluntary-sale/consultation.webp',
                    'body' => '個人・法人を問わず、不動産の任意売却を通じて、ご家族や関係者の再出発をお手伝いします。',
                    'sections' => [
                        [
                            'heading' => '売却価格',
                            'items' => [
                                '市場価格を踏まえ、売却後に残る債務を減らせるように売却価格を検討します。',
                            ],
                        ],
                        [
                            'heading' => '持ち出し費用',
                            'items' => [
                                '仲介手数料や滞納管理費などの諸費用を、売却代金から精算できるか確認します。',
                            ],
                        ],
                        [
                            'heading' => '引っ越し時期・費用',
                            'items' => [
                                '買主や債権者との調整により、引っ越しの希望時期や費用について交渉できる場合があります。',
                            ],
                        ],
                        [
                            'heading' => 'プライバシー',
                            'items' => [
                                '通常の不動産売却と同じ方法で進めるため、近隣に事情を知られにくいのが特徴です。',
                            ],
                        ],
                        [
                            'heading' => '残債の返済方法',
                            'items' => [
                                '収入や生活状況に応じて、売却後に残る債務の分割払いなどを債権者と相談します。',
                            ],
                        ],
                    ],
                ],
                $resaleRenovation => [
                    'title' => '買取再販・リフォーム',
                    'color' => '#94d4a6',
                    'illustration' => '/images/lumilab/introductions/resale-renovation/renovation.webp',
                    'body' => '郊外の築古物件を自社で買い取り、自社施工のリフォームで再生して、再び市場に送り出します。',
                    'sections' => [
                        [
                            'heading' => '築古物件の買取・仕入',
                            'items' => [
                                '郊外の中古戸建て買取',
                                '郊外の中古マンション買取',
                                '小規模収益物件・古家付土地の買取',
                            ],
                        ],
                        [
                            'heading' => '自社施工リノベーション',
                            'items' => [
                                '古民家・築古戸建て再生リフォーム',
                                '現代モダンクラシック仕様改修',
                                '機能性・デザイン性向上工事',
                            ],
                        ],
                    ],
                ],
                $businessBrokerage => [
                    'title' => '事業者向け仲介（BtoB）',
                    'color' => '#95cef8',
                    'illustration' => '/images/lumilab/introductions/business-brokerage/properties.webp',
                    'body' => '宅建業者様に向けて、開発用地や一棟収益物件、事業用不動産をご紹介し、仲介します。',
                    'sections' => [
                        [
                            'heading' => '開発用地（売買）',
                            'items' => [
                                '戸建分譲（建売）用地',
                                '一棟マンション用地',
                                '一棟ハイツ・アパート用地',
                            ],
                        ],
                        [
                            'heading' => '一棟収益物件（売買）',
                            'items' => [
                                '一棟収益マンション',
                                '一棟収益アパート',
                                '一棟テナントビル・商業ビル',
                            ],
                        ],
                        [
                            'heading' => '事業用不動産（売買・賃貸）',
                            'items' => [
                                '商業ビル・テナントビル',
                                '店舗・事務所用地',
                                'ロードサイド物件',
                            ],
                        ],
                    ],
                ],
                $corporateRealEstate => [
                    'title' => '法人向けCRE戦略',
                    'color' => '#c6acee',
                    'illustration' => '/images/lumilab/introductions/corporate-real-estate/planning.webp',
                    'body' => '中小法人の財務状況や資産形成を見据え、不動産の購入や保有資産の活用方法をご提案します。',
                    'sections' => [
                        [
                            'heading' => '収益不動産・資産購入コンサルティング',
                            'items' => [
                                '法人の財務状況に応じた収益物件の選定・提案',
                                '節税・資産形成を目的とした一般不動産の購入支援',
                                '本業とのシナジーを生む事業用不動産の取得戦略',
                            ],
                        ],
                        [
                            'heading' => '保有不動産の最適化・有効活用',
                            'items' => [
                                '社有地・遊休資産の有効活用・組換え提案',
                                '拠点（事務所・店舗・倉庫）の移転・統廃合コンサルティング',
                                '保有資産の流動化・処分支援',
                            ],
                        ],
                        [
                            'heading' => '不動産コスト・管理見直し',
                            'items' => [
                                '賃料・保有コスト適正化サポート',
                                '企業不動産の維持管理・バリューアップ戦略',
                            ],
                        ],
                    ],
                ],
                $propertySupport => [
                    'title' => 'サポート・活用支援',
                    'color' => '#f8aaa6',
                    'illustration' => '/images/lumilab/introductions/property-support/consultation.webp',
                    'body' => '個人のお客様から、不動産の売買や買取、相続、空き家についてのご相談を承ります。',
                    'sections' => [
                        [
                            'heading' => '一般不動産サポート',
                            'items' => [
                                '不動産買取相談・査定',
                                '権利調整・特殊物件の相談',
                                '相続・空き家対策コンサルティング',
                            ],
                        ],
                    ],
                ],
            ],
        ],
    ],
];
