# Mimamori Inari

- Status: active
- Scope: `Ryosuke-Shigi/codex-practice001` / MimamoriInari Domain + 暦adapter + HTTP + React UI / SVG
- Last reviewed: 2026-11-30

## 目的と現在の段階

子どもの誕生日を基準に、今日から先の節目・季節行事の日付、表示名、回数を計算して表示するアプリです。

- 段階: Domain計算、暦adapter、HTTP、React画面・SVG素材の実装チェックポイント
- 組込みBrowserで入力・結果の両Pageを5 viewportずつ、計10 view確認し、横overflowはありません。844×390で今回描画された3枚のカード画像も、独立した静止視覚確認で新たな指摘はありません。OSの動き軽減・touch・Formal Browser、Launcher内crop/navigationの確認は残っています。
- PRODUCT全体の完了を示すものではありません。

## 入力と出力

- `MilestoneInputDTO` は生年月日、`Gender`、基準日を受け取る純データ入力です。日付計算は `Asia/Tokyo` を基準にします。
- `MilestoneService::generate()` は `MilestoneResultDTO` を返します。結果には基準日時点の `CurrentAgeDTO`、日付順の `MilestoneListDTO` と `MilestoneDTO`、取得不能な個別行事の `UnavailableEventDTO` が含まれます。
- `CalendarRepositoryInterface` は西暦年を受け取り `CalendarYearDTO` を返す取得境界です。暦DTOは対象年、公開日付、明示された年1回保証、行事別の取得不能理由を保持します。
- DTOはデータ搬送のみを担います。外部通信や画面表現を担いません。
- 公開propsのTypeScript型は `resources/js/Pages/MimamoriInari/types.ts` に宣言し、両React Pageが利用します。入力値・送信中状態、結果の表示とカード操作は各Page / Componentの一時stateで扱います。

## 計算仕様

- 対象は満8歳未満です。`mimamori_inari.max_age_years` と `horizon_months` が年齢上限と予測期間を決めます。
- 基準日はJSTのtodayを1回だけ確定して使います。出力範囲は `today <= date < min(today + horizon, birthDate + maxAge)` です。範囲内に入った行事は、その当日に満年齢上限へ達したかを再判定して除外しません。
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

- `config/mimamori_inari.php` は15行事の名称、表示名、素材キー、計算方式、個別条件を定義します。同日順もこの定義順です。
- `EventType` と `CalculationType` が行事キーと計算方式を限定します。`MilestoneDateStrategyFactory` は5方式（`DayOffset`、`MonthYearAnniversary`、`FixedMonthDay`、`AgeYearFixedDate`、`ExternalCalendarDate`）を各Strategyへ対応づけます。
- `MilestoneService` は設定・入力・必要な暦年データを組み合わせ、範囲、回数、表示名、並び順、未取得通知を生成します。
- `CalendarRepositoryInterface` は `ShirugearCalendarRepository` にbindingされています。提供元JSONの取得と検証、暦年スナップショットcacheを行います。
- `Index` Pageは公開入力propsとフォーム状態を、`Result` Pageは公開結果props・年齢・行事カードを表示するReact画面です。Artisan Command、Scheduler、専用Model、Migrationは追加していません。

## HTTP入口と入力プライバシー

- `GET /mimamori-inari`（`mimamori-inari.index`）はJSTの基準日と設定年齢上限を入力props（`asOfDate`、`maxAgeYears`）として返します。`POST /mimamori-inari`（`mimamori-inari.generate`）は計算結果props（基準日、現在年齢、行事、取得不能行事）を返します。両方とも現状は同一路径です。
- POST本文はformまたはJSONで、計算入力として読むのは `birth_date` と `gender` だけです。JST基準日を一度確定し、生年月日を正規化したうえで、厳密な実在日、未来日でないこと、満8歳未満であることを検証します。query値を本文入力に代用しません。
- `MimamoriInariRequestPrivacy` はこの2 routeだけに適用し、StartSessionより前に実行されるmiddleware priorityです。GET/HEADにqueryがあれば固定pathへ303 redirectし、通常の共有session開始前に終了します。POSTではCSRF検証前にqueryを除去し、本文による通常の処理を続けます。他routeのmiddlewareやURL処理には適用しません。
- validation errorは固定メッセージだけをflashし、submitted old inputは保存しません。既存sessionとCSRF保護は維持します。Responderは許可したpropsだけを返し、日付を `Y-m-d`、enumを値に整形し、nullableな回数は `null` のまま返します。
- 対象route応答には `private, no-store` と `no-referrer` を設定します。`app.debug=false` の本番向け構成で、例外応答本文に入力値と例外messageが出ないことを確認するテストがあります。global exception handlerは変更していません。この確認をdebug有効時へ一般化しません。
- HTTP Feature testは、`getYear` 処理中に固定例外を起こしてメモリ上のMonolog TestHandlerに記録を1件生成し、標準相当のLineFormatterで整形されたログに `MilestoneService::generate` と `GenerateMilestonesAction::__invoke` を通るtraceが含まれることを確認します。この例では記録のmessageと整形結果に合成生年月日・性別がなく、500応答本文とsessionにも残らないことを検査します。このケースの検査は任意の例外、ログ経路、trace全般での非記録を保証しません。
- DTO/scalar引数を比較する非書込runtime probeは別証拠です。アプリ生成URL、ユーザーの手入力URL、上流で受信済みのlogも別の境界として扱います。
- React入力は一時stateで扱い、送信開始・画面離脱・復元時に当該フォームのDOM値とstateを消します。今回の組込みBrowser確認ではPOST送信中に日付を空・性別選択を解除し、未送信の再読込後も空であることを確認しました。Back/Forwardの既存実測記録は保持していますが、今回のUI変更後には再実施していません。

## テストで固定する範囲

`tests/Unit/MimamoriInari/MilestoneServiceTest.php` は、日数・月年記念日、性別条件、月末と閏日、年齢と予測期間境界、固定日と七五三、出生年を含む回数、命名、同日順、暦日欠損・理由保持・他カード維持、明示保証の有無を固定します。`tests/Unit/MimamoriInari/ShirugearCalendarRepositoryTest.php` は、提供元JSONの抽出・厳密な年/日付/version検証、cache更新、完全スナップショットのfallback、部分的な日付欠損時の他日付維持を固定します。`tests/Feature/MimamoriInari/MimamoriInariHttpTest.php` はroute、form/JSON入力、日付・年齢境界、session/CSRF維持、query除去、固定error flash、allowlisted propsとprivacy headersを確認します。例外ケースでは `app.debug=false` のテスト構成で500本文、session、1件の整形済みエラーログにおける合成入力値の不在も検査します。この事例を例外・ログ・trace全般へ一般化しません。

## React画面とSVG素材

- `Index.tsx` は誕生日・性別の入力、POST送信と入力破棄を、`Result.tsx` は年齢・行事propsの表示と再入力を扱います。`InariHeader.tsx`、`MilestoneCards.tsx` と機能CSSは見出し・行事カード・局所motionを担います。
- 入力は固定POST本文で送信します。HTML formにもPOST方式と固定actionを明示し、通常のInertia送信は `preserveState: false` です。共通sessionとCSRFを維持し、`useForm` / remember / storage / queryへ生年月日・性別を保存しません。派生結果の一時的な履歴と生入力は区別します。
- 入力エラーは該当欄へ関連付け、最初のエラーへfocusします。結果では可視SVGに副題を表示し、同じ文字列を読み上げる見出しを別途重複表示しません。screen reader用見出しへfocusし、その直下に年齢を示します。再入力は固定URLへのGETです。ブラウザーBackが必ず入力画面へ戻るとは扱いません。
- 行事名、日付、順序、残日数、取得不能通知はBackendの公開propsを表示し、カード操作でその内容を並べ替えたり推測で補ったりしません。暦API欠損時も確定した行事を維持し、取得不能な月日や空一覧のカードは作りません。
- 素材は `public/images/mimamoriinari/` の6用途directoryに静的SVG23件を置きます。15行事の画像はIntersectionObserverで初回表示時に要求し、読み込み成功後は同じ描画を保ちます。読み込み中・失敗時は既定青狐を残し、行事propsは変えません。画面側のSVGは `scene-base` / `scene-motion` とheaderの `header-art` を参照し、可視タイトルを一度だけ表示します。
- 書体はFontsource配布のZen Maru Gothic 5.3.1から400/700をsame-originで配信し、OFL 1.1の `LICENSE.txt` を同梱します。実行時の外部font通信は追加しません。出典は[Fontsource](https://fontsource.org/fonts/zen-maru-gothic/about)と[Google Fonts原本](https://github.com/googlefonts/zen-marugothic)です。導入文は「ちいさな成長に、おおきなお祝いを。」です。
- 入力headerの局所motionは手動停止・画面外・document非表示で止め、結果の行事motionはdocument表示中かつ一覧内で可視のカードだけを動かします。画面到着時の紙めくりは、入力・結果の両Pageに全幅でCSS 400ms適用されます。カード送りの紙めくりはcompact横表示でactive cardが実際に変わった場合だけ再生し、pointer操作を遮りません。Result POST到着時は見出しと画面表示を確認し、途中frameのtransform/opacityを直接実測したのは再入力GET到着時です。演出完了後に消えることも確認しました。背景は固定の絵本紙面です。CSSでは動きを減らす設定で装飾motionを止めますが、OS設定での実受入確認は未実施です。Launcher用icon・selection・backgroundは既存判断どおり静止SVGで、selection/backgroundは同一静止ファイルをposter参照にも使います。作品定義と専用Seederの実装は済み、実DB適用とLauncher受入は後続です。
- mobile縦・tablet縦は1列、tablet横・PCは最大幅付き2列、compactなmobile横は横スクロールと有限の前後操作です。組込みBrowserではCSS viewport 390×844、844×390、768×1024、1024×768、1440×900の各サイズで入力・結果の両Pageを確認し、見出し・副題・focus・年齢・CTA・横overflowを実測しました。844×390では行事cardを最大30remに中央配置する調整を行い、3行事画像の静止表示を独立確認済みです。OSの動き軽減・touch操作・Formal Browser受入、Launcherでの画像crop/navigation確認は別に残っています。
- Pageテストは `Components/MimamoriInari/__tests__/` に置きます。既存のPages探索にテストを配信ページとして含めないため、Pageの隣へは置きません。現在の対象UIテスト20件、JavaScript全体74ファイル・512件、型検査、production buildは成功しています。PHP637 tests / 6742 assertionsはBackend変更のない既存結果で、今回再実行していません。通常Browserの実測とFormal Browser受入は別の証拠です。

## 素材・画面・作品登録の追加ロードマップ

既存の12工程を維持します。6用途directory、静的SVG制作、React画面接続、Links Launcherの作品定義と専用Seeder実装までを確認済みの実装チェックポイントとします。実DBへの作品登録と本番Seeder適用は別工程です。

### 本人確定

- 素材rootは `public/images/mimamoriinari/` です。旧誤名は使用しません。
- 素材は用途ごとに分けます。新しい作品は既存のLinks Launcherへ追加します。
- 青狐による透過アイコンと、柔らかいピンク色の絵本風背景を制作します。青狐の外見と画風を統一します。

### 追加工程

- ④-A: 素材ディレクトリを準備する。
- ④-B: アプリ用SVG素材15点に加え、既定の青狐、一体型header、animationの制作を継続する。
- ④-C: Links Launcher専用素材を用意する。
- ⑤-A: アプリ画面を実装する。
- ⑤-B: Links Launcherへ作品を登録する。
- ⑥: アプリとLauncherの受入確認を行う。
- ⑧: 本番への作品登録と公開導線の実動確認を行う。Seederの本番適用は本人担当とします。

### 採用済みの制作判断と後続の未決事項

- 初期案の `mascot/`、`headers/`、`events/`、`backgrounds/`、`loading/`、`links-launcher/` の6下位directoryは実制作で採用しました。独立した選択アニメーションは採用せず、選択画像・背景は静止SVGをposter参照にも使います。
- SVGの構図、viewBox寸法、形式は今回の制作判断として選び、実ファイル23件を用意しています。既存の独立した素材確認を維持し、今回のcompact横画面調整で新たに描画された3行事カード画像も独立して確認し、新たな指摘はありません。OSの動き軽減・touch・Formal Browser確認、およびLauncher内のcropとnavigation受入は残っています。
- `projectId=mimamori-inari`、作品UUID `b0cbc855-8170-452f-85e9-fd636de3c288`、`/mimamori-inari` への直結、および定義上の9件目としての追加は採用し実装済みです。priorityは既存定義を変更せず、新規項目を9番目に置きます。実DBへの反映と公開順の実測は未実施です。

### 受入確認の境界

- Links Launcherでは同一originのroot-relative素材参照を使えます。既存素材を移動したり、共通rendererを再設計したりする前提はありません。
- 現行表示は、single viewでは選択画像を矩形 `contain`、3D carouselでは円形clip内で中央 `cover` します。選択画像が表示される場合にアイコンを同時表示する要件はありません。動きを減らす設定でselection posterがなければ静的titleを表示し、background posterがなければbackground画像は表示しません。本作品もこの既存契約に従い、実アセットはすべて静止SVGです。実画面でのcrop・静止状態の最終確認は残っています。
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
3. 現在の15行事はConfigの `image_key` と画面の素材マッピング・SVGへ接続しています。行事追加時は `EventType`、Config、公開TypeScript型、素材マッピングとSVGを合わせ、表示名・行事キーとの対応をテストします。
4. 外部暦フィールドを増やす場合は `CalendarYearDTO`、Repository契約と `ExternalCalendarDateStrategy` の対応を確認し、欠損・曖昧理由と年1回保証をテストします。HTTP adapterの変更では、提供元契約、厳密な応答検証、年別snapshotの整合性と独立検証も確認します。

責務分割とDTOの一般規則は [architecture.md](../architecture.md)、テスト方針は [testing.md](../testing.md)、共通責務境界は [responsibility-boundaries.md](../ai/rules/responsibility-boundaries.md) を参照してください。
