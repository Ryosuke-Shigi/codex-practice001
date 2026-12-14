<?php

return [
    // この一覧UUIDだけ初期表示をDBから読み、設定行がなくてもConfigを再検索しない。
    'database_initial_presentation_keys' => [],

    // Launcher UUID => 'single' または 'carousel'。未指定時は3Dカルーセル。
    'initial_presentations' => [],
];
