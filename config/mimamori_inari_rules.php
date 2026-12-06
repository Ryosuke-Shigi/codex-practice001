<?php

use App\Enums\MimamoriInari\SupportDateKind;
use App\Enums\MimamoriInari\SupportEventType;

$checkups = 'https://www.cfa.go.jp/policies/boshihoken/nyuyojikenshin';
$checkupManual = 'https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/d0eb1a48-cf1d-4f57-ac60-e55f28a5ab22/64c82150/20251028_policies_boshihoken_nyuyojikenshin_20.pdf';
$oneMonthCheckupManual = 'https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/d0eb1a48-cf1d-4f57-ac60-e55f28a5ab22/c8f94584/20261019_policies_boshihoken_nyuyojikenshin_32.pdf';
$checkupQa = 'https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/d0eb1a48-cf1d-4f57-ac60-e55f28a5ab22/de8cc8f6/20260729_policies_boshihoken_nyuyojikenshin_31.pdf';
$vaccineSchedule = 'https://id-info.jihs.go.jp/immunization/schedule/2026/20261001_routine.pdf';
$vaccineScheduleEffectiveAt = '2026-10-01';
$regularVaccinations = 'https://www.mhlw.go.jp/web/t_doc?dataId=79016000';
$childcare = 'https://www.cfa.go.jp/policies/kokoseido/kodomoen/gaiyou';
$schoolYear = 'https://www.mext.go.jp/a_menu/shotou/shugaku/detail/1422233.htm';

return [
    // 制度・資料の適用日とは分けて、情報を確認した日を記録します。
    'checked_at' => '2026-12-07',

    // 期間は半開区間です。制度の通常対象範囲は根拠の記録用で、個別判定には使いません。
    // 掲載期の指定がなければ参考期間、または参考日以降（参考日もなければ出生後）に掲載します。
    'rules' => [
        SupportEventType::BirthRegistration->value => [
            'date_kind' => SupportDateKind::ReferenceDate->value,
            'reference' => ['days' => 13],
            'guidance' => '国内で生まれた場合の届出の目安です。',
            'confirmation_guidance' => 'まだ届け出ていない場合は、市区町村の戸籍窓口へ確認してください。',
            'official_url' => 'https://www.moj.go.jp/ONLINE/FAMILYREGISTER/5-1.html',
            'source_urls' => ['https://www.moj.go.jp/content/001295268.pdf'],
            'effective_at' => null,
        ],
        SupportEventType::HealthInsurance->value => [
            'date_kind' => SupportDateKind::GuidanceOnly->value,
            'guidance' => '勤務先の健康保険や市区町村の国民健康保険など、加入先に手続き方法を確認してください。',
            'official_url' => 'https://www.mhlw.go.jp/stf/newpage_21539.html',
            'source_urls' => [
                'https://www.nenkin.go.jp/section/faq/kounen/dependents/add/shinseiji.html',
                'https://www.nenkin.go.jp/service/kounen/tekiyo/hihokensha1/20141202.html',
            ],
            'effective_at' => null,
        ],
        SupportEventType::ChildAllowance->value => [
            'date_kind' => SupportDateKind::ReferenceDate->value,
            'reference' => ['days' => 15],
            'guidance' => '出生後の申請時期の目安です。申請先や支給開始月を確認してください。',
            'confirmation_guidance' => 'まだ申請していない場合は、市区町村や勤務先の窓口へ確認してください。',
            'official_url' => 'https://www.cfa.go.jp/policies/kokoseido/jidouteate/annai',
            'source_urls' => ['https://www.cfa.go.jp/policies/kokoseido/jidouteate/faq/ippan/'],
            'effective_at' => null,
        ],
        SupportEventType::ChildMedicalSubsidy->value => [
            'date_kind' => SupportDateKind::GuidanceOnly->value,
            'guidance' => '対象や手続きは地域によって異なります。お住まいの市区町村で確認してください。',
            'official_url' => 'https://www.cfa.go.jp/policies/boshihoken/kodomoiryouhityousa-r7',
            'source_urls' => [],
            'effective_at' => null,
        ],
        SupportEventType::BabyVisit->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['days' => 0], ['months' => 4]],
            'guidance' => '生後4か月頃までが訪問の目安です。日程は市区町村で確認してください。',
            'official_url' => 'https://www.cfa.go.jp/policies/kokoseido/sukusuku',
            'source_urls' => [
                'https://kokasen.cfa.go.jp/support-programs',
                'https://kokasen.cfa.go.jp/site/wp-content/uploads/2025/09/000817793.pdf',
            ],
            'effective_at' => null,
        ],

        SupportEventType::HealthCheck1m->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['days' => 28], ['days' => 42]],
            'guidance' => '受診日や予約方法を市区町村や出産した医療機関で確認してください。',
            'official_url' => $checkups,
            'source_urls' => [$oneMonthCheckupManual, $checkupQa],
            'effective_at' => null,
        ],
        SupportEventType::HealthCheck3To6m->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 3], ['months' => 7]],
            'guidance' => '対象月齢や案内方法は市区町村で確認してください。',
            'official_url' => $checkups,
            'source_urls' => [$checkupManual],
            'effective_at' => null,
        ],
        SupportEventType::HealthCheck9To11m->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 9], ['months' => 12]],
            'guidance' => '対象月齢や案内方法は市区町村で確認してください。',
            'official_url' => $checkups,
            'source_urls' => [$checkupManual],
            'effective_at' => null,
        ],
        SupportEventType::HealthCheck18m->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 18], ['months' => 24]],
            'guidance' => '実際の受診日は市区町村の案内で確認してください。',
            'official_url' => $checkups,
            'source_urls' => [$checkupManual, 'https://laws.e-gov.go.jp/law/340AC0000000141'],
            'effective_at' => null,
        ],
        SupportEventType::HealthCheck3y->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 36], ['months' => 48]],
            'guidance' => '実際の受診日は市区町村の案内で確認してください。',
            'official_url' => $checkups,
            'source_urls' => [$checkupManual, 'https://laws.e-gov.go.jp/law/340AC0000000141'],
            'effective_at' => null,
        ],
        SupportEventType::HealthCheck5y->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 54], ['months' => 66]],
            'additional_listing_period' => [['school_years' => -2], ['school_years' => -1]],
            'guidance' => '実施の有無や受診日は市区町村で確認してください。',
            'confirmation_guidance' => '標準の目安と実施時期が異なることがあります。市区町村に確認してください。',
            'official_url' => $checkups,
            'source_urls' => [$checkupQa, $schoolYear],
            'effective_at' => null,
        ],

        SupportEventType::VaccinationFirst->value => [
            'date_kind' => SupportDateKind::ReferenceDate->value,
            'reference' => ['months' => 2],
            'guidance' => '生後2か月頃から始まる予防接種について、自治体や医療機関の案内を確認してください。',
            'confirmation_guidance' => '接種の種類と時期は、自治体や医療機関の案内を確認してください。',
            'official_url' => 'https://id-info.jihs.go.jp/immunization/schedule/currently/index.html',
            'source_urls' => [$vaccineSchedule],
            'effective_at' => $vaccineScheduleEffectiveAt,
        ],
        SupportEventType::VaccinationBcg->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 5], ['months' => 8]],
            'scheme_period' => [['days' => 0], ['months' => 12]],
            'guidance' => '標準的な接種時期の目安です。自治体や医療機関で確認してください。',
            'official_url' => 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/kenkou/kekkaku-kansenshou/yobou-sesshu/vaccine/bcg/index.html',
            'source_urls' => [$vaccineSchedule, $regularVaccinations],
            'effective_at' => $vaccineScheduleEffectiveAt,
        ],
        SupportEventType::VaccinationMr1->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 12], ['months' => 24]],
            'scheme_period' => [['months' => 12], ['months' => 24]],
            'guidance' => '第1期の通常の対象年齢に基づく目安です。接種時期は自治体や医療機関で確認してください。',
            'official_url' => 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/kenkou/kekkaku-kansenshou/yobou-sesshu/vaccine/mr/index.html',
            'source_urls' => [$vaccineSchedule, $regularVaccinations],
            'effective_at' => $vaccineScheduleEffectiveAt,
        ],
        SupportEventType::VaccinationVaricella->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 12], ['months' => 15]],
            'scheme_period' => [['months' => 12], ['months' => 36]],
            'guidance' => '初回の標準的な時期の目安です。その後の接種は自治体や医療機関で確認してください。',
            'official_url' => 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/kenkou/kekkaku-kansenshou/varicella/',
            'source_urls' => [$vaccineSchedule, $regularVaccinations],
            'effective_at' => $vaccineScheduleEffectiveAt,
        ],
        SupportEventType::VaccinationJapaneseEncephalitis->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 36], ['months' => 48]],
            'scheme_period' => [['months' => 6], ['months' => 90]],
            'guidance' => '第1期初回の標準的な時期の目安です。接種日程は自治体や医療機関で確認してください。',
            'official_url' => 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/kenkou/kekkaku-kansenshou/yobou-sesshu/vaccine/japanese-encephalitis/index.html',
            'source_urls' => [$vaccineSchedule, $regularVaccinations],
            'effective_at' => $vaccineScheduleEffectiveAt,
        ],
        SupportEventType::VaccinationMr2->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['school_years' => -1], ['school_years' => 0]],
            'scheme_period' => [['school_years' => -1], ['school_years' => 0]],
            'guidance' => '通常の小学校就学前1年間が目安です。自治体や医療機関の案内を確認してください。',
            'official_url' => 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/kenkou/kekkaku-kansenshou/yobou-sesshu/vaccine/mr/index.html',
            'source_urls' => [$vaccineSchedule, $regularVaccinations, $schoolYear],
            'effective_at' => $vaccineScheduleEffectiveAt,
        ],

        SupportEventType::PreparationWeaning->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 5], ['months' => 7]],
            'guidance' => '生後5〜6か月頃が目安です。お子さんの発育や様子に合わせて準備しましょう。',
            'official_url' => 'https://www.cfa.go.jp/policies/boshihoken/junyuu/',
            'source_urls' => ['https://www.cfa.go.jp/sites/default/files/node/basic_page/field_ref_resources/ff38becb-bbd1-41f3-a95e-3a22ddac09d8/8ad42093/20230401_policies_boshihoken_123.pdf'],
            'effective_at' => null,
        ],
        SupportEventType::PreparationToothbrushing->value => [
            'date_kind' => SupportDateKind::GuidanceOnly->value,
            'guidance' => '乳歯が生え始める頃に、歯のお手入れを確認しましょう。',
            'official_url' => 'https://kennet.mhlw.go.jp/information/information/teeth/h-02-007.html',
            'source_urls' => ['https://kennet.mhlw.go.jp/information/information/teeth/h-02-003.html'],
            'effective_at' => null,
        ],
        SupportEventType::PreparationNursery->value => [
            'date_kind' => SupportDateKind::GuidanceOnly->value,
            'listing_period' => [['days' => 0], ['school_years' => 0]],
            'guidance' => '見学や申込みの時期は、お住まいの市区町村や施設で確認してください。',
            'official_url' => $childcare,
            'source_urls' => [$schoolYear],
            'effective_at' => null,
        ],
        SupportEventType::PreparationKindergarten->value => [
            'date_kind' => SupportDateKind::ReferencePeriod->value,
            'period' => [['months' => 36], ['school_years' => 0]],
            'guidance' => '満3歳頃からの目安です。見学や募集の時期は、施設の案内で確認してください。',
            'official_url' => $childcare,
            'source_urls' => ['https://www.mext.go.jp/a_menu/shotou/new-cs/youryou/you/you.pdf', $schoolYear],
            'effective_at' => null,
        ],
        SupportEventType::PreparationElementarySchool->value => [
            'date_kind' => SupportDateKind::ReferenceDate->value,
            'reference' => ['school_years' => 0],
            'listing_period' => [['school_years' => -1], ['school_years' => 0]],
            'guidance' => '通常の就学年度が目安です。入学式や準備の日程は学校や市区町村で確認してください。',
            'official_url' => $schoolYear,
            'source_urls' => [],
            'effective_at' => null,
        ],
        SupportEventType::PreparationSchoolbag->value => [
            'date_kind' => SupportDateKind::GuidanceOnly->value,
            'listing_period' => [['school_years' => -1], ['school_years' => 0]],
            'guidance' => '就学前に、通学かばんについて学校からの準備案内を確認しましょう。',
            'official_url' => 'https://kyoiku.pref.ibaraki.jp/about/public-relations/kyoiku-ibaraki/plus556/',
            'source_urls' => [$schoolYear],
            'effective_at' => null,
        ],
    ],
];
