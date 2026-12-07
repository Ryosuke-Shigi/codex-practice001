# Mimamori Inari

- Status: active
- Scope: `Ryosuke-Shigi/codex-practice001` / MimamoriInari Domain + 暦adapter + HTTP + React UI / image assets
- Last reviewed: 2026-12-02

## 目的と現在の段階

子どもの誕生日を基準に、今日から先の節目・季節行事の日付、表示名、回数を計算して表示するアプリです。

- 段階: 旧15行事を維持した子育て支援カードのDomain/API/React実装チェックポイント。新規画像素材は制作候補で、decode・画面統合・受入は未完了です。
- 過去に記録した5 viewport・10 view確認は、その時点のUIを対象とする履歴です。採用画像への差替え後、組込みBrowserで入力・結果の両Pageを390×844、844×390、768×1024、1024×768、1440×900の全5 viewportで確認し、全10 viewで `scrollWidth === viewport width` でした。OSの動き軽減設定での実動、touch、Formal Browser、Launcher内crop/navigationの受入確認は未実施です。
- PRODUCT全体の完了を示すものではありません。

## 入力と出力

- `MilestoneInputDTO` は生年月日、`Gender`、基準日を受け取る純データ入力です。日付計算は `Asia/Tokyo` を基準にします。
- `MilestoneService::generate()` は `MilestoneResultDTO` を返します。`MilestoneResultDTO.events` は、お祝い `MilestoneDTO` と支援 `SupportMilestoneDTO` を統合し、確定順に保持する一つの `MilestoneListDTO` です。結果は `CurrentAgeDTO` と `UnavailableEventDTO` も搬送します。
- `CalendarRepositoryInterface` は西暦年を受け取り `CalendarYearDTO` を返す取得境界です。暦DTOは対象年、公開日付、明示された年1回保証、行事別の取得不能理由を保持します。
- DTOはデータ搬送のみを担います。外部通信や画面表現を担いません。
- 公開propsのTypeScript型は `resources/js/Pages/MimamoriInari/types.ts` に宣言し、両React Pageが利用します。入力値・送信中状態、結果の表示とカード操作は各Page / Componentの一時stateで扱います。

## 計算仕様

- 対象は満8歳未満です。`mimamori_inari.max_age_years` と `horizon_months` が年齢上限と予測期間を決めます。
- 基準日はJSTのtodayを1回だけ確定して使います。お祝いカードの日付の出力条件は `today <= date < min(today + horizon, birthDate + maxAge)` です。範囲内に入った行事は、その当日に満年齢上限へ達したかを再判定して除外しません。支援カードの掲載期との重なりは責務配置を参照してください。
- 出生日からの日数: お七夜は+6日、お宮参りは男児+30日・女児+32日を目安、お食い初めは+99日。
- 月・年の記念日: ハーフバースデーは+6か月、初誕生は+12か月。通常の誕生日は2歳以後です。月末日が存在しない月はその月の末日に寄せます。
- 2月29日生まれは平年の誕生日を2月28日とします。記念日の年数は元の出生日を基準に計算し、寄せた日付を次年の基準へ繰り越しません。
- 固定日: お正月1/1、ひな祭り3/3（女児のみ）、こどもの日5/5（全員）、七夕7/7、ハロウィン10/31、クリスマス12/25。
- 七五三は出生年を基準にします。男児は3歳・5歳、女児は3歳・7歳となる年の11/15で、当日の満年齢を条件にしません。
- 節分と十五夜は年別 `CalendarYearDTO` の日付を使います。通常の月・日を暦日として推定しません。
- 同日の結果はConfigの定義順を保ちます。全体は日付順、同日はその順で返します。
- 行事回数は出生年を含めて数え、過去日を表示対象から除外する前に算出します。初回は「はじめての」、2回目以後は「Nかいめの」を表示名に付け、回数が不明なら基本名を使います。初回専用名の行事には回数接頭辞を付けません。
- 暦日付が不明なら該当行事の通常カードを除き、行事と理由を個別通知に残します。他の行事は維持します。年1回保証は入力で明示された場合だけ利用し、既定は保証なしです。過去年の全件取得は要求せず、必要な対象年だけを参照します。

## 責務配置

- `config/mimamori_inari.php` は全38カード（お祝い15、手続き5、健診6、予防接種6、生活準備6）の名称、表示名、カテゴリ、画像キー、旧計算方式または支援rule参照を定義します。同日順も定義順です。`config/mimamori_inari_rules.php` は支援23件の日付基準・参考日・期間・掲載期・通常制度対象範囲・公式情報URLと参照URLを管理し、確認日 `checked_at` と適用日 `effective_at` を区別します。
- `EventType` と `CalculationType` が行事キーと計算方式を限定します。`MilestoneDateStrategyFactory` は5方式（`DayOffset`、`MonthYearAnniversary`、`FixedMonthDay`、`AgeYearFixedDate`、`ExternalCalendarDate`）を各Strategyへ対応づけます。
- `MilestoneService` は設定・入力・必要な暦年データを組み合わせ、範囲、回数、表示名、並び順、未取得通知を生成します。
- 支援イベントは `CardCategory`、`SupportEventType`、`SupportDateKind`、`SupportStatus`、`ArtworkKey` で分類し、`SupportScheduleCalculator` が期間重複と状態を計算します。ここでAはJST基準日、Bは出生日です。対象窓 `[A, min(A + 12か月, B + 8年))` と掲載期の重なりを使い、内部の終了境界はexclusive、公開する `periodEnd` は最終日inclusiveです。整列用の内部日付は掲載期が開始済みならA、将来なら掲載開始日です。同日は定義順です。Aは実開始日でも公開実施日・期限でもありません。個人条件に依存する実期限はnullのままです。参考日の経過は手続不能・資格消滅を意味せず確認案内を返します。個別の掲載期があればその範囲を使い、掲載終了の根拠もない案内はアプリ年齢上限まで表示します。これは制度の実期限・資格終了を意味しません。
- `MilestoneResultDTO` は旧15行事のDTOを置き換えず、支援DTOを追加したunionを保持します。支援DTOは搬送のみで、日付・カテゴリ・状態・公式URLなどを運びます。追加DTOは既存の公開結果を構成するデータ搬送で、永続化を追加しません。
- `CalendarRepositoryInterface` は `ShirugearCalendarRepository` にbindingされています。提供元JSONの取得と検証、暦年スナップショットcacheを行います。
- `Index` Pageは公開入力propsとフォーム状態を、`Result` Pageは公開結果props・年齢・行事カードを表示するReact画面です。Artisan Command、Scheduler、専用Model、Migrationは追加していません。
- 5歳児健診に限り、標準目安（54〜66か月）と対象年度との和集合で表示期間を決めます。就学年度の開始日は4月1日で、4月1日生まれと4月2日以降を区別します。詳細な数値・定義はConfigとテストを参照し、ここでは重複一覧化しません。

## HTTP入口と入力プライバシー

- `GET /mimamori-inari`（`mimamori-inari.index`）はJSTの基準日と設定年齢上限を入力props（`asOfDate`、`maxAgeYears`）として返します。`POST /mimamori-inari`（`mimamori-inari.generate`）は計算結果props（基準日、現在年齢、行事、取得不能行事）を返します。両方とも現状は同一路径です。
- POST本文はformまたはJSONで、計算入力として読むのは `birth_date` と `gender` だけです。JST基準日を一度確定し、生年月日を正規化したうえで、厳密な実在日、未来日でないこと、満8歳未満であることを検証します。query値を本文入力に代用しません。
- `MimamoriInariRequestPrivacy` はこの2 routeだけに適用し、StartSessionより前に実行されるmiddleware priorityです。GET/HEADにqueryがあれば固定pathへ303 redirectし、通常の共有session開始前に終了します。POSTではCSRF検証前にqueryを除去し、本文による通常の処理を続けます。他routeのmiddlewareやURL処理には適用しません。
- validation errorは固定メッセージだけをflashし、submitted old inputは保存しません。既存sessionとCSRF保護は維持します。Responderは許可したpropsだけを返し、日付を `Y-m-d`、enumを値に整形し、nullableな回数は `null` のまま返します。
- 対象route応答には `private, no-store` と `no-referrer` を設定します。`app.debug=false` の本番向け構成で、例外応答本文に入力値と例外messageが出ないことを確認するテストがあります。global exception handlerは変更していません。この確認をdebug有効時へ一般化しません。
- HTTP Feature testは、`getYear` 処理中に固定例外を起こしてメモリ上のMonolog TestHandlerに記録を1件生成し、標準相当のLineFormatterで整形されたログに `MilestoneService::generate` と `GenerateMilestonesAction::__invoke` を通るtraceが含まれることを確認します。この例では記録のmessageと整形結果に合成生年月日・性別がなく、500応答本文とsessionにも残らないことを検査します。このケースの検査は任意の例外、ログ経路、trace全般での非記録を保証しません。
- DTO/scalar引数を比較する非書込runtime probeは別証拠です。アプリ生成URL、ユーザーの手入力URL、上流で受信済みのlogも別の境界として扱います。
- React入力は一時stateで扱い、送信開始・画面離脱・復元時に当該フォームのDOM値とstateを消します。画像差替え後の組込みBrowserでは、再入力GET後に日付欄が空・性別選択なしであることを確認しました。送信開始・pagehide・pageshow時の破棄は対象Componentテストで確認しています。POST送信中・未送信再読込・Back/Forwardの既存実測記録は以前の確認結果として保持し、今回の最終UIに対する再実施とは扱いません。

## テストで固定する範囲

`tests/Unit/MimamoriInari/MilestoneServiceTest.php` は、日数・月年記念日、性別条件、月末と閏日、年齢と予測期間境界、固定日と七五三、出生年を含む回数、命名、同日順、暦日欠損・理由保持・他カード維持、明示保証の有無を固定します。`tests/Unit/MimamoriInari/ShirugearCalendarRepositoryTest.php` は、提供元JSONの抽出・厳密な年/日付/version検証、cache更新、完全スナップショットのfallback、部分的な日付欠損時の他日付維持を固定します。`tests/Feature/MimamoriInari/MimamoriInariHttpTest.php` はroute、form/JSON入力、日付・年齢境界、session/CSRF維持、query除去、固定error flash、allowlisted propsとprivacy headersを確認します。例外ケースでは `app.debug=false` のテスト構成で500本文、session、1件の整形済みエラーログにおける合成入力値の不在も検査します。この事例を例外・ログ・trace全般へ一般化しません。

## React画面と画像素材

- 支援カードの「公式情報を確認」は、元の結果一覧を維持して別タブで開きます。

- `Index.tsx` は誕生日・性別の入力、POST送信と入力破棄を、`Result.tsx` は年齢・行事propsの表示と再入力を扱います。`InariHeader.tsx`、`MilestoneCards.tsx` と機能CSSは見出し・行事カード・局所motionを担います。
- 入力は固定POST本文で送信します。HTML formにもPOST方式と固定actionを明示し、通常のInertia送信は `preserveState: false` です。共通sessionとCSRFを維持し、`useForm` / remember / storage / queryへ生年月日・性別を保存しません。派生結果の一時的な履歴と生入力は区別します。
- 生年月日は年・月・日の3つの選択欄を使います。初期値はサーバーが渡すJSTの `asOfDate` と女の子です。`maxAgeYears` と既存の `addYearsNoOverflow` による満年齢判定に合わせ、未来日・満年齢上限以上・実在しない日付は候補に含めません。年月の変更後も有効な値は維持し、無効になった月日だけを候補範囲内へ補正します。送信本文は従来どおり `birth_date` と `gender` だけです。
- 初期値と入力破棄後の空欄は区別します。送信開始・画面離脱時は選択値・DOM・既定選択を消し、送信完了だけを理由に初期値へ戻しません。送信開始前のキャンセルでは入力を維持します。BFCache復帰時は入力を消して固定URLへ空のGETを一度送り、`replace: true` / `preserveState: false` で最新のサーバー日付を取得するまで送信を止めます。通常の表示時には追加GETを送りません。再入力GETでは、その時点の本日と女の子を初期表示します。以下の過去の空欄・性別未選択という測定記録は、変更前の画面を対象とします。
- 入力エラーは該当欄へ関連付け、最初のエラーへfocusします。結果headerは静的WebP画像を使い、アプリ名と副題を正確な可視HTML見出しとして一度ずつ示します。結果到着時は副題見出しへfocusし、その直下に年齢を示します。再入力は固定URLへのGETです。ブラウザーBackが必ず入力画面へ戻るとは扱いません。
- 行事名、日付、順序、残日数、取得不能通知はBackendの公開propsを表示し、カード操作でその内容を並べ替えたり推測で補ったりしません。暦API欠損時も確定した行事を維持し、取得不能な月日や空一覧のカードは作りません。
- 結果画面は「すべて」と5カテゴリ（お祝い、手続き、健診、予防接種、生活準備）の計6フィルターを初期状態で全件表示します。絞り込みは受信済みpropsのReact内データを使い、data API、POST、navigationを発生させません。現在のカードIDが絞り込み後にも残る場合は選択位置を維持し、残らない場合は先頭へ移ります。該当カードがないときは「これからの予定はありません」と表示します。画像のlazy取得は別の通信です。
- 支援カードの追加画像キーは `procedure`、`health_check`、`vaccination`、`weaning`、`toothbrushing`、`nursery`、`kindergarten`、`elementary_school`、`schoolbag` です。既存15画像と合わせて `ArtworkKey` が識別します。新規画像は未納・未統合でも既存の青狐SVG fallbackを維持します。制作候補の存在やReactのkey mappingを素材完成・再生確認とは扱いません。
- 採用原版PNG25点と40点のWebP派生を保全します。15行事はallowlistに基づく960px／480pxの静止WebPをIntersectionObserverで初回可視時に読み込みます。静止画像の読み込み中・失敗時は既定の青狐SVGを表示します。絵柄部分の `EventArtwork.tsx` は、静止画像が読み込めて絵柄が画面内にあるとき、`events/motion/` の対応する自己完結SVGを読み込みます。15行事のきつねが尻尾を振り、絵柄にある草木が揺れ、星がきらめきます。元の尻尾を取り除いた背景、動く尻尾・枝先、手前に重なる胴体や小物を別の層として重ねます。七夕では、短冊に隠れていた笹の葉・葉脈・枝を描き足し、固定背景に重ねます。4枚の短冊と分離した葉はそれぞれ元の輪郭を保ち、吊り元や付け根を支点に回転します。尻尾と手前の花はそれぞれ透過画像の層に分けます。再生中は、独立した層の角度と、元絵に描かれた星・灯籠・ぼんぼり・月などの発光部の明暗を変化させます。草木の揺れと各光源の明暗は位相をずらし、動きは折り返しと周期の継ぎ目で速度がつながるようにします。尻尾・草木・短冊は約3.6秒で自動で繰り返し、発光部はそれぞれの周期で明滅します。15行事の480px／960pxのSVGを用意し、manifestに埋め込んだ原画のSHA、動く部位と支点、尾の角度範囲、各光源の周期を記録します。
- 入力heroは既存の `links-launcher/selection.webp` を同じURLのまま使います。装飾画像として空のaltと `contain` を指定し、縦画面ではフォーム上に200px、幅のある横画面ではフォーム横に220px、低い横画面では112pxで配置します。画像が取得できない場合は枠ごと除き、フォームを中央へ戻します。入力欄のstate・focus・送信処理は維持し、代替画像の追加要求は行いません。
- 書体はFontsource配布のZen Maru Gothic 5.3.1から400/700をsame-originで配信し、OFL 1.1の `LICENSE.txt` を同梱します。実行時の外部font通信は追加しません。出典は[Fontsource](https://fontsource.org/fonts/zen-maru-gothic/about)と[Google Fonts原本](https://github.com/googlefonts/zen-marugothic)です。入力の文言は「ちいさな成長に、おおきなお祝いを」「これからの記念日を見よう」です。
- headerと背景は静止画です。絵柄のループは、到着時・compact横表示の行事切替時に使う紙めくりと独立しています。停止ボタンは設けません。SVG読み込み中、取得失敗時、絵柄が画面外にあるとき、document非表示時、OSの動き軽減設定が有効なときは静止画像を表示します。再び画面内に入り、再生条件がそろうと自動でループします。IntersectionObserverがない場合は静止表示にします。紙めくりは有限400msで、animationendと450msのfallback timerで片付けます。動きを減らす設定、document非表示、画面外、compact breakpoint、端末の向きが変わった場合は進行中の演出を終わらせ、復帰しても再生しません。844×390の実画面測定では、カード480pxに対し紙めくりも480px幅で中央に配置され、カードとの位置差は1px未満でした。装飾幅67.1875px、duration400ms、pointer-events:noneを確認し、完了後にDOMから消えました。カード送り演出はpointer操作を遮りません。Launcher用icon・selection・backgroundは既存SVG URLとviewBoxを維持し、各SVG内へ静的WebPを埋め込みます。実DB適用、Launcher登録、crop・navigation受入は後続です。
- mobile縦・tablet縦は1列、tablet横・PCは最大幅付き2列、compactなmobile横は横スクロールと有限の前後操作です。過去の5 viewport確認は、その時点のUIを対象とする履歴です。画像差替え後は入力・結果両Pageを全5 viewportで確認し、全10 viewの横幅overflowはありませんでした。390/768幅で1列、1024/1440幅で2列、844×390でカード480px中央配置を実測しました。再入力GET後の生年月日欄は空で性別選択なし、console errorは0件、Zen Maru Gothic 700のdocument.fonts.checkはtrueでした。OSの動き軽減設定での実動、touch操作、Formal Browser受入、Launcherでの画像crop/navigation確認は未実施です。
- 入力heroの用途変更後は、入力画面を390×844、844×390、768×1024、1024×768、1440×900で確認し、全5 viewで横overflowがなく、青狐全体とフォームが表示されました。390×844では入力・結果への遷移・結果見出しfocus・再入力GET後の日付空欄と性別未選択を確認しました。結果画面の全5 viewportを今回再検証したことは意味しません。通常Browserのconsole errorは0件でした。
- Pageテストは `Components/MimamoriInari/__tests__/` に置きます。既存のPages探索にテストを配信ページとして含めないため、Pageの隣へは置きません。入力hero追加後の対象UIテスト32件は成功しました。画像失敗時にhero枠が消え、入力済みの日付・性別・focusと送信処理を保つ回帰ケースを含みます。JavaScript全体74ファイル・524テストも `--maxWorkers=2` で成功し、型検査とproduction buildも成功しました。既定並列数での全体実行では既存LinksLauncher integration testが20秒timeoutになり、単独実行では通過しましたが、負荷との因果関係は確定していません。PHP637 tests / 6742 assertionsはBackend変更のない過去の結果で、今回再実行していません。通常Browserの実測とFormal Browser受入は別の証拠です。
- 年月日選択・初期値・文言の追加後は、入力画面25テスト、JavaScript全体75ファイル・554テスト、型検査とproduction buildが成功しました。閏日・2100年・可変年齢上限の候補、月日補正、POST形、送信・離脱時の破棄、BFCacheイベント処理をテストしています。通常Browserでは380×844、390×844、844×390、1280×720で3欄のラベルと高さ44px、年→月→日のTab移動、横overflowなし、文言と初期値を確認しました。390×844では候補操作から結果表示、絵柄SVGの読み込みと有限終了、再入力GET後の本日・女の子を確認し、console error / warningとHTTP errorは0件でした。実際のBFCache格納・復帰、OS設定、touch、読み上げ音声はこの追加確認では未測定です。復帰GETが失敗した場合は空欄・送信不可を維持し、明示的な再読み込みか新しいGETで回復します。

## 素材・画面・作品登録の追加ロードマップ

既存の12工程を維持します。既存の6用途directory、静的SVG、React画面接続、Links Launcherの作品定義と専用Seeder実装を基点に、工程④の限定追加として採用画像への差替えを進めています。実DBへの作品登録と本番Seeder適用は別工程です。

### 本人確定

- 素材rootは `public/images/mimamoriinari/` です。旧誤名は使用しません。
- 素材は用途ごとに分けます。新しい作品は既存のLinks Launcherへ追加します。
- 青狐による透過アイコンと、柔らかいピンク色の絵本風背景を制作します。青狐の外見と画風を統一します。

### 追加工程

- ④-A: 素材ディレクトリを準備する。
- ④-B: 行事画像15点、header、背景・装飾、loadingなどアプリ用画像素材を制作し、画面へ接続する。
- ④-C: Links Launcher専用素材を用意する。
- ⑤-A: アプリ画面を実装する。
- ⑤-B: Links Launcherへ作品を登録する。
- ⑥: アプリとLauncherの受入確認を行う。
- ⑧: 本番への作品登録と公開導線の実動確認を行う。Seederの本番適用は本人担当とします。

### 採用済みの制作判断と後続の未決事項

- `mascot/`、`headers/`、`events/`、`backgrounds/`、`loading/`、`links-launcher/` の既存6下位directoryを維持します。絵柄の動作用SVG派生とmanifestは `events/motion/` へ追加し、既存PNG・WebPを上書きしません。独立した選択アニメーションは採用せず、Launcher画像と背景は既存SVG参照の中へ静止WebPを保持します。
- 採用原版PNG25点と40点のWebP表示用派生を追加しました。既定の青狐と紙面は既存SVGを維持します。入力heroは本人承認により採用済みのLauncher選択画像を再利用し、新しい素材は追加していません。別途生成済み原版の保全・受領は、この製品組込みと分けて残件とします。PNG/WebPの静止比較では新たな指摘はありません。入力hero追加前の入力・結果10画面の独立した静止確認ではHigh / Mediumの指摘はなく、390×844で再入力リンクの末尾1文字が折り返すLowの任意改善候補があります。入力hero追加後の5入力画面と390×844の結果画面の独立した静止確認でも、新たな指摘はありません。独立担当による追加前後の画像現物の直接比較は未成立です。アニメーションの美しさ・滑らかさ・自然さは判定していません。OSの動き軽減・touch・Formal Browser、およびLauncher内crop/navigation受入は残っています。
- `projectId=mimamori-inari`、作品UUID `b0cbc855-8170-452f-85e9-fd636de3c288`、`/mimamori-inari` への直結、および定義上の9件目としての追加は採用し実装済みです。priorityは既存定義を変更せず、新規項目を9番目に置きます。実DBへの反映と公開順の実測は未実施です。

### 受入確認の境界

- Links Launcherでは同一originのroot-relative素材参照を使えます。既存素材を移動したり、共通rendererを再設計したりする前提はありません。
- 現行表示は、single viewでは選択画像を矩形 `contain`、3D carouselでは円形clip内で中央 `cover` します。選択画像が表示される場合にアイコンを同時表示する要件はありません。動きを減らす設定でselection posterがなければ静的titleを表示し、background posterがなければbackground画像は表示しません。今回のLauncher素材は既存SVG参照URLとviewBoxを保って静止WebPを内包します。実画面でのcrop・静止状態の最終確認は残っています。
- 本作品の5参照propsは通常 `selectionImageSource`、`selectionImagePosterSource`、`backgroundImageSource`、`backgroundImagePosterSource` の4件で、選択画像があるため `iconImageSource` はnullです。アイコン素材自体も定義に保持され、選択画像がない場合は既存のアイコンfallback規則に従います。single/carousel両方式、動きを減らす設定、実ファイルのdecode・crop・静止状態は受入時に確認します。
- `PortfolioLinksLauncherSeeder` は作品定義9件を全走査するため、新品の空DBを初期化するときは全9件を登録します。既存DBへみまもりイナリだけを追加する場合は、通常Seederが既存行を再設定するため実行せず、`MimamoriInariPortfolioLinkSeeder` を明示実行します。専用Seederを `DatabaseSeeder` や既存Seederから自動呼び出す登録はありません。専用Seederの実DB実行はまだ行っていません。
- production Seederは[Links Launcherの正本](links-launcher.md)に従い、本人担当と別確認の条件を維持します。本番登録やナビゲーション変更はこのロードマップ記録では実行しません。

現在の共通表示・素材参照・Seederの規則は[Links Launcherの正本](links-launcher.md)を参照してください。

## 外部暦連携

- 提供元は[シルギア暦API](https://api.shirugear.com/koyomi/)。年ごとの固定URLへGETし、1900年から2100年だけを受け付けます。リダイレクトを追わず、返却年、日付、暦データversionを検証します。
- 開発環境では実装Repository経由で2026年の節分2/3・十五夜9/25を確認しています。本番予定環境での取得は未確認です。
- 節分は名称が「節分」の日を使います。十五夜は通常の旧暦8月15日（閏月ではない日）を使います。2033年は、[提供元の暦API仕様](https://api.shirugear.com/koyomi/)で12月22日から始まる月を閏11月とする方式に基づきます。
- 必要な年だけを動的に取得します。キャッシュ対象は応答JSON全体ではなく、検証済みの公開2日付、版などから成る年別snapshotです。固定された複数年分のデータではありません。有効期限は `mimamori_inari.calendar_cache_ttl_seconds` で管理します。
- 節分と十五夜は同一の年・提供元versionの完全な組として保存・fallbackします。更新結果が片方でも欠ける場合は異なる取得世代の日付を混ぜず、既存の完全snapshotがあればそれを使います。通常カードの個別欠損処理では、欠けた日付だけを除き他の行事・日付を維持します。
- 提供元が年1回を保証する情報は付与しないため、暦由来行事の回数と表示名prefixは省略されます。生年月日や性別を提供元へ送信・保存しません。
- [利用規約](https://api.shirugear.com/terms/)では無料での営利利用が可能で、国内IPからの利用に限られ、条件は変更される場合があります。確認時点で必須credit条項は見当たりません。製品には提供元方式の説明を置きます。利用条件は文面を直接確認してください。

## 拡張手順

1. 新しい行事キーは `EventType` にcaseを追加します。Config参照は `EventType::from` を使うため、Configへの追記だけでは登録になりません。
2. 既存の5方式で表せる行事なら、対応する計算方式と条件をConfigへ追加し、Domainテストで日付・適格条件・回数・同日順を固定します。新しい計算方式が必要なら、既存の責務境界に従ってStrategy、`CalculationType`、Factoryの対応も合わせて設計します。
3. 現在の15行事はConfigの `image_key` と画面の静的画像マッピングへ接続しています。行事追加時は `EventType`、Config、公開TypeScript型、素材マッピングと画像を合わせ、表示名・行事キーとの対応をテストします。
4. 外部暦フィールドを増やす場合は `CalendarYearDTO`、Repository契約と `ExternalCalendarDateStrategy` の対応を確認し、欠損・曖昧理由と年1回保証をテストします。HTTP adapterの変更では、提供元契約、厳密な応答検証、年別snapshotの整合性と独立検証も確認します。
5. 支援カードを追加・変更する場合は `config/mimamori_inari.php` にカード定義を追加し、支援ruleの参照先を `config/mimamori_inari_rules.php` と整合させます。`SupportEventType` / `CardCategory` / `SupportDateKind` / `SupportStatus` とも対応させ、参考日・対象期間・掲載期・公式情報の確認日と適用日を分けて記録します。個人条件から期限を確定できない場合は期限を設定せず、通常制度の一般案内に留めます。計算範囲・終了境界・並び順・参考日経過後の案内を `SupportScheduleCalculator` のテストで固定し、画面の公開union型とカテゴリ・画像key mappingも合わせます。公的情報の更新判断は正本と直接照合してください。

責務分割とDTOの一般規則は [architecture.md](../architecture.md)、テスト方針は [testing.md](../testing.md)、共通責務境界は [responsibility-boundaries.md](../ai/rules/responsibility-boundaries.md) を参照してください。
