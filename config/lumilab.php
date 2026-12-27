<?php

$businesses = '1ccc7da2-ddda-4de1-ab89-16bf348dc183';
$realEstate = '7cd2055a-a03c-4b94-b6c0-9d4b28742d6c';
$voluntarySale = 'fa325cbe-cd38-4c5d-a514-d37fdedc3309';
$resaleRenovation = 'a70163d4-429c-4473-8208-acda3e1107f8';
$businessBrokerage = 'dcbaa7e5-285c-4f2b-b297-ee2d6c35140b';
$corporateRealEstate = 'd9923e58-736c-42d7-bcef-ece7e453364d';
$propertySupport = 'f78bc29d-f438-40a8-bbbc-0e50b957d5fe';

return [
    'tagline' => '全ての人に最幸の選択肢を',
    'scenes' => [
        'top' => ['meadow' => '/images/lumilab/meadow/three-paths.webp'],
        $businesses => [
            'meadow' => '/images/lumilab/entrance/clearing.webp',
            'gate' => [
                'inside' => '/images/lumilab/entrance/gate/inside.webp',
                'frame' => '/images/lumilab/entrance/gate/portal.svg',
                // 同じ意匠を左右に配置。片側だけを差し替えることもできる。
                'left' => '/images/lumilab/entrance/gate/panel.svg',
                'right' => '/images/lumilab/entrance/gate/panel.svg',
            ],
        ],
        $realEstate => [
            'heading' => '/images/lumilab/services/heading.svg',
            'city' => '/images/lumilab/services/streetscape.webp',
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
        'background' => '#fffdf6',
        'content' => 'text',
    ],

    // 配列の順が表示順。並べ替えてもURLと選択中のUUIDは変えない。
    'launchers' => [
        $businesses => [
            'title' => '事業を選ぶ',
            // 門の背景とは独立して、共通の回転・選択を利用する。
            'presentation' => 'carousel',
            'showPresentationSwitch' => false,
            'links' => [
                '12b833d4-b80f-4930-890b-8c0110092b52' => [
                    'title' => '不動産コーディネーション',
                    'color' => '#f4c568',
                    'launcher' => $realEstate,
                    'content' => 'icon',
                    'icon' => '/images/lumilab/entrance/icons/house-key.svg',
                    'description' => '不動産の売買・再生・活用を通じて、お客様に合った選択肢を提案します。',
                ],
                // 共通カルーセルで選択できるが、公開する紹介・子一覧はまだない。
                '2fcc7602-7e37-44e5-a0ca-e3399666749f' => [
                    'title' => '電球（作成中）',
                    'description' => '開発中',
                    'color' => '#4196bf',
                    'content' => 'icon',
                    'lucide' => 'Lightbulb',
                ],
                '089759ed-4630-4b86-86b3-66a309735ab3' => [
                    'title' => '葉（作成中）',
                    'description' => '開発中',
                    'color' => '#6b9c39',
                    'content' => 'icon',
                    'lucide' => 'Leaf',
                ],
            ],
        ],
        $realEstate => [
            'title' => '不動産コーディネーション',
            // この一覧だけ専用表示に固定し、Portfolio の切替候補には加えない。
            'presentation' => 'ordered-list',
            'showTopLink' => false,
            'links' => [
                $voluntarySale => [
                    'title' => '任意売却（個人再生・企業再生）',
                    'color' => '#f4c568',
                    'illustration' => '/images/lumilab/introductions/voluntary-sale/consultation.webp',
                    'body' => '個人・法人の再生',
                    'sections' => [
                        [
                            'heading' => '売却価格',
                            'image' => '/images/lumilab/introductions/voluntary-sale/sections/price.webp',
                            'feature' => '市場価格に近い価格で売れるため、残債を多く減らせる',
                            'items' => [],
                        ],
                        [
                            'heading' => '持ち出し費用',
                            'image' => '/images/lumilab/introductions/voluntary-sale/sections/fees.webp',
                            'feature' => '仲介手数料や滞納管理費などの諸費用は、売却代金から精算可能',
                            'items' => [],
                        ],
                        [
                            'heading' => '引っ越し時期・費用',
                            'image' => '/images/lumilab/introductions/voluntary-sale/sections/moving.webp',
                            'feature' => '買主様・債権者との調整により、希望時期の相談や引っ越し代の確保が交渉できる場合がある',
                            'items' => [],
                        ],
                        [
                            'heading' => 'プライバシー',
                            'image' => '/images/lumilab/introductions/voluntary-sale/sections/privacy.webp',
                            'feature' => '通常の不動産売却と同じ方法のため、近隣に事情を知られにくい',
                            'items' => [],
                        ],
                        [
                            'heading' => '残債の返済方法',
                            'image' => '/images/lumilab/introductions/voluntary-sale/sections/repayment.webp',
                            'feature' => '収入や生活状況に応じて、分割払いなど柔軟に交渉できる',
                            'items' => [],
                        ],
                    ],
                ],
                $resaleRenovation => [
                    'title' => '買取再販・リフォーム',
                    'color' => '#94d4a6',
                    'illustration' => '/images/lumilab/introductions/resale-renovation/renovation.webp',
                    'body' => '郊外築古物件の自社買取＆自社施工再生',
                    'sections' => [
                        [
                            'heading' => '築古物件の買取・仕入',
                            'image' => '/images/lumilab/introductions/resale-renovation/sections/purchase.webp',
                            'feature' => '遠方や築古、権利関係で敬遠されがちな物件もスピーディーに査定・買取',
                            'items' => [
                                '郊外の中古戸建て買取',
                                '郊外の中古マンション買取',
                                '小規模収益物件・古家付土地の買取',
                            ],
                        ],
                        [
                            'heading' => '自社施工リノベーション',
                            'image' => '/images/lumilab/introductions/resale-renovation/sections/renovation.webp',
                            'feature' => '外注コストを抑え、細部（床材や巾木、収納など）までこだわり抜いた高品質な自社施工によるバリューアップ',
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
                    'body' => '宅建業者様向けの土地・一棟物件仲介',
                    'sections' => [
                        [
                            'heading' => '開発用地（売買）',
                            'image' => '/images/lumilab/introductions/business-brokerage/sections/site.webp',
                            'feature' => '用途に応じた法令制限、事業収支、造成特性などを的確に把握し、宅建業者様のスムーズな事業化をサポート',
                            'items' => [
                                '戸建分譲（建売）用地',
                                '一棟マンション用地',
                                '一棟ハイツ・アパート用地',
                            ],
                        ],
                        [
                            'heading' => '一棟収益物件（売買）',
                            'image' => '/images/lumilab/introductions/business-brokerage/sections/apartment.webp',
                            'feature' => '投資妙味のある一棟物件を、同業者間ネットワークを活かしてスピーディーにマッチング',
                            'items' => [
                                '一棟収益マンション',
                                '一棟収益アパート',
                                '一棟テナントビル・商業ビル',
                            ],
                        ],
                        [
                            'heading' => '事業用不動産（売買・賃貸）',
                            'image' => '/images/lumilab/introductions/business-brokerage/sections/commercial.webp',
                            'feature' => '事業用特有の立地条件やリーシングを見据えた物件情報を展開',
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
                    'body' => '中小法人の財務・資産形成を見据えた不動産購入・活用コンサルティング',
                    'sections' => [
                        [
                            'heading' => '収益不動産・資産購入コンサルティング',
                            'image' => '/images/lumilab/introductions/corporate-real-estate/sections/investment.webp',
                            'feature' => '単なる物件紹介ではなく、企業の財務改善や中長期の資産価値向上を見据えた「買うべき物件」をプロの視点で的確にコンサルティング',
                            'items' => [
                                '法人の財務状況に応じた収益物件の選定・提案',
                                '節税・資産形成を目的とした一般不動産の購入支援',
                                '本業とのシナジーを生む事業用不動産の取得戦略',
                            ],
                        ],
                        [
                            'heading' => '保有不動産の最適化・有効活用',
                            'image' => '/images/lumilab/introductions/corporate-real-estate/sections/office.webp',
                            'feature' => '企業の財務体質強化や事業成長を見据えた、不動産の多角的な最適化を支援',
                            'items' => [
                                '社有地・遊休資産の有効活用・組換え提案',
                                '拠点（事務所・店舗・倉庫）の移転・統廃合コンサルティング',
                                '保有資産の流動化・処分支援',
                            ],
                        ],
                        [
                            'heading' => '不動産コスト・管理見直し',
                            'image' => '/images/lumilab/introductions/corporate-real-estate/sections/management.webp',
                            'feature' => '経営視点に立った不動産コストの見直しと資産価値の最大化を提案',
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
                    'body' => '一般個人の不動産売買・買取・相続等の相談',
                    'sections' => [
                        [
                            'heading' => '一般不動産サポート',
                            'image' => '/images/lumilab/introductions/property-support/sections/support.webp',
                            'feature' => '地域に根差したネットワークと実務経験に基づく、柔軟な課題解決力',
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
