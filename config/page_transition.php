<?php

return [
    'defaults' => [
        'enabled' => false,
        'in_pattern' => 1,
        'out_pattern' => 1,
        'color' => '#0e1b2b',
        'image' => null,
    ],

    // パターンIDはReact側の演出定義と対応させます。
    'in_patterns' => [
        1 => 'fade-in',
    ],
    'out_patterns' => [
        1 => 'fade-out',
    ],
];
