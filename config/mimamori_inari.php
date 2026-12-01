<?php

use App\Enums\MimamoriInari\CalculationType;
use App\Enums\MimamoriInari\EventType;
use App\Enums\MimamoriInari\Gender;

return [
    'max_age_years' => 8,
    'horizon_months' => 12,
    'calendar_cache_ttl_seconds' => 86400,

    // 同日の行事はこの定義順で返します。
    'events' => [
        EventType::Oshichiya->value => [
            'name' => 'お七夜・命名式',
            'display_name' => 'おしちや・めいめいしき',
            'image_key' => EventType::Oshichiya->value,
            'calculation' => CalculationType::DayOffset->value,
            'rule' => ['days' => 6],
        ],
        // お宮参りの日付は目安です。
        EventType::Omiyamairi->value => [
            'name' => 'お宮参り',
            'display_name' => 'おみやまいり',
            'image_key' => EventType::Omiyamairi->value,
            'calculation' => CalculationType::DayOffset->value,
            'rule' => ['days_by_gender' => [Gender::Male->value => 30, Gender::Female->value => 32]],
        ],
        EventType::Okuizome->value => [
            'name' => 'お食い初め',
            'display_name' => 'おくいぞめ',
            'image_key' => EventType::Okuizome->value,
            'calculation' => CalculationType::DayOffset->value,
            'rule' => ['days' => 99],
        ],
        EventType::HalfBirthday->value => [
            'name' => 'ハーフバースデー',
            'display_name' => 'ハーフバースデー',
            'image_key' => EventType::HalfBirthday->value,
            'calculation' => CalculationType::MonthYearAnniversary->value,
            'rule' => ['months' => 6],
        ],
        EventType::FirstBirthday->value => [
            'name' => '初誕生・一升餅・選び取り',
            'display_name' => 'はじめてのおたんじょうび',
            'image_key' => EventType::FirstBirthday->value,
            'calculation' => CalculationType::MonthYearAnniversary->value,
            'rule' => ['months' => 12],
        ],
        EventType::Birthday->value => [
            'name' => '誕生日',
            'display_name' => 'おたんじょうび',
            'image_key' => EventType::Birthday->value,
            'calculation' => CalculationType::MonthYearAnniversary->value,
            'rule' => ['minimum_years' => 2],
        ],
        EventType::NewYear->value => [
            'name' => 'お正月',
            'display_name' => 'おしょうがつ',
            'image_key' => EventType::NewYear->value,
            'calculation' => CalculationType::FixedMonthDay->value,
            'rule' => ['month' => 1, 'day' => 1],
        ],
        EventType::Setsubun->value => [
            'name' => '節分',
            'display_name' => 'せつぶん',
            'image_key' => EventType::Setsubun->value,
            'calculation' => CalculationType::ExternalCalendarDate->value,
            'rule' => [],
        ],
        EventType::Hinamatsuri->value => [
            'name' => 'ひな祭り',
            'display_name' => 'ひなまつり',
            'image_key' => EventType::Hinamatsuri->value,
            'calculation' => CalculationType::FixedMonthDay->value,
            'gender' => Gender::Female->value,
            'rule' => ['month' => 3, 'day' => 3],
        ],
        EventType::ChildrensDay->value => [
            'name' => 'こどもの日',
            'display_name' => 'こどものひ',
            'image_key' => EventType::ChildrensDay->value,
            'calculation' => CalculationType::FixedMonthDay->value,
            'rule' => ['month' => 5, 'day' => 5],
        ],
        EventType::Tanabata->value => [
            'name' => '七夕',
            'display_name' => 'たなばた',
            'image_key' => EventType::Tanabata->value,
            'calculation' => CalculationType::FixedMonthDay->value,
            'rule' => ['month' => 7, 'day' => 7],
        ],
        EventType::Tsukimi->value => [
            'name' => 'お月見・十五夜',
            'display_name' => 'おつきみ',
            'image_key' => EventType::Tsukimi->value,
            'calculation' => CalculationType::ExternalCalendarDate->value,
            'rule' => [],
        ],
        EventType::Halloween->value => [
            'name' => 'ハロウィン',
            'display_name' => 'ハロウィン',
            'image_key' => EventType::Halloween->value,
            'calculation' => CalculationType::FixedMonthDay->value,
            'rule' => ['month' => 10, 'day' => 31],
        ],
        EventType::Shichigosan->value => [
            'name' => '七五三',
            'display_name' => 'しちごさん',
            'image_key' => EventType::Shichigosan->value,
            'calculation' => CalculationType::AgeYearFixedDate->value,
            'rule' => [
                'month' => 11,
                'day' => 15,
                'ages_by_gender' => [Gender::Male->value => [3, 5], Gender::Female->value => [3, 7]],
            ],
        ],
        EventType::Christmas->value => [
            'name' => 'クリスマス',
            'display_name' => 'クリスマス',
            'image_key' => EventType::Christmas->value,
            'calculation' => CalculationType::FixedMonthDay->value,
            'rule' => ['month' => 12, 'day' => 25],
        ],
    ],
];
