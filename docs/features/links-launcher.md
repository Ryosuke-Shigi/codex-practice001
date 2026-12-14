# LinksLauncher

- Status: active
- Scope: `Ryosuke-Shigi/codex-practice001` / 共通選択機能とPortfolio入口
- Last reviewed: 2026-12-14

## 目的と入口

DBの導線を `LinksLauncher → Link → LinksLauncher または page` として扱うPRODUCT実装。段数を固定せず、Portfolioの作品定義を共通本体へ埋め込まない。LumiLab専用版は含めない。
TOPのSTARTは `/portfolio/links-launcher` を開く。旧 `/projects` の作品選択URLはPortfolio一覧へ接続し、段階選択URLは独立した段階画面として維持する。旧一覧専用コードは撤去済み。START以外の既存導線、段階から「作品一覧へ」で対応作品を選択した一覧へ戻る操作は維持する。

| Route | 役割 |
| --- | --- |
| `GET /links-launchers/{linksLauncherKey}` | UUIDによる共通一覧。任意のselectedLinkKeyで初期選択 |
| `GET /portfolio/links-launcher` | 固定したPortfolio UUIDを開く。旧project指定もLink UUIDへ変換 |
| `/projects`、`/projects?project=<有効な作品ID>` | 旧一覧URLの互換入口。Portfolio一覧を開き、指定作品が有効なら選択状態にする。不正なquery、view、hash、重複query、未知のkey、未知の作品IDは未選択一覧へ退避する |
| `/projects?project=<既存作品ID>&view=stages` | 維持する独立した開発段階選択page |
| `/projects/logs` | アプリログ画面を維持し、画面の戻りリンクをPortfolio一覧の `logs` 選択へ接続する |

旧一覧URLは `Projects/Select` Page名を互換入口として残し、ブラウザーの実URLを検査してから置換GETで最新のPortfolio Pageとpropsを取得する。保存済みInertia履歴の旧Page・propsも同じ経路で扱う。直接の作品一覧ではなく段階表示を復元するのは、有効な作品IDと `view=stages` の組だけ。

本体の不正UUID・不存在は標準404。論理削除済みは404で「現在 非公開」と表示し、本体名・説明・Link・画像参照を返さない。公開0件は200で「表示できるリンクはありません」。1件は前後操作なし、2件以上は循環する。無効・非表示・別所属の選択キーは表示対象の先頭へ戻す。

## 旧入口・履歴・素材の互換

- `/portfolio/links-lanchar` と `/links-lanchars/{UUID}` は正式入口へ転送する。パスのUUIDで先に宛先を確定し、重複キー・配列・符号化を含む元のqueryをその後に引き継ぐ。同名queryでパスのUUIDを置き換えない。
- 改名前の `LinksLanchar/Show` は薄いPageで旧propsを正式propsへ変換し、同じ履歴項目を正式URL・Pageへ置換する。旧 `Unavailable` も互換Pageで表示する。共通DTOに旧項目を追加しない。
- 旧到着印は同一origin・同じ一覧UUID・query・hashの履歴に限り引き継ぐ。Inertia 2.3.21の `router.restore` はキー欠落時に初期履歴へfallbackするため、履歴復帰では復号済みの当該Pageを確認する。同じURLの別項目に到着印がなければ戻るを作らない。保存直後の印は元のPageと保存値を照合する。
- ビルド更新でasset versionが異なる場合もInertiaの再取得を維持し、元の履歴項目・再取得リクエスト・完了した公開Pageの対応を確認して有効な到着印だけを復元する。HTTPではfragmentが送られずqueryも正規化されるため、サーバーURLの文字列表現を旧印の照合に使わない。元の印と履歴の完全一致を先に確認し、最新propsを保持した同じ項目のURL置換で正式パス・元のqueryとfragmentを保つ。保存済みの旧propsを再表示せず、最新のサーバー応答が非公開なら印を引き継がない。
- 素材本体は `public/images/links-launcher/`。旧 `public/images/links-lanchar` は正式ディレクトリへの相対シンボリックリンクとし、保存済みpropsの旧パスを配信する。Linuxのシンボリックリンクを保持するcheckoutを前提とする。画像の内容・寸法・動きは改名で変えない。

## データと制約

Migrationは `database/migrations/2026_11_23_000000_create_links_lanchar_tables.php`。

- links_launchers / LinksLauncher: 不変のUUID v4、任意のタイトル・説明、日時、論理削除。
- links / Link: 不変のUUID v4、所属UUID、表示・素材設定、任意の行き先・優先度、表示フラグ、日時、論理削除。
- link_pages / LinkPage: 既存pageの保存URL。作品ページ本体をこのテーブルへ移動しない。

所属先は物理削除を制限する。行き先は最大1つ、両方NULLは許可。行き先の物理削除では参照をNULLにしてLinkを残す。MySQLでSET NULLと排他制約を両立するため、仮想列destination_reference_countのCHECKを使い、この列を表示データへ出さない。本体の論理削除で配下Linkや所属キーを変えない。通常のEloquent更新ではUUID変更を拒否する。
取得は所属一致・表示中・未削除だけ。数値優先度を先、優先度昇順、更新日時降順とし、0・負数・NULLを許可する。完全同値に追加のIDソートを持ち込まない。

## 責務とファイル

共通側からPortfolio定義・作品一覧・STARTへ依存しない。[PHP責務](../architecture.md)と[React責務](../frontend.md)を正本とする。

| ファイル・範囲 | 責務 |
| --- | --- |
| app/Http/Controllers/LinksLauncher/ShowLinksLauncherController.php | HTTP入口・入力形式・ActionとResponderへの受け渡し |
| app/Actions/LinksLauncher/Queries/ShowLinksLauncherAction.php | 取得・状態分類・初期選択の参照ユースケース |
| app/Repositories/LinksLauncher/ | 本体・所属Link・参照先の一括取得と順序。初期表示は独立した InitialPresentationRepositoryInterface で取得 |
| app/DTO/LinksLauncher/ | Input・取得snapshot・Result・LinkDTO・LinkListDTOという値の境界 |
| app/Responders/LinksLauncher/LinksLauncherResponder.php | 状態別HTTP応答・Inertia props |
| 同ディレクトリのLinkDisplayResolver.php | 一覧単位の球体色割当と表示値の補完 |
| 同ディレクトリのURL ResolverとSelector | 同じinterfaceの2実装を注入し、一箇所で選択 |
| app/Providers/AppServiceProvider.php | サイト側で指定したTOPの相対URLを共通Responderへ遅延注入 |
| resources/js/Pages/LinksLauncher/ | props・metaの入口と専用非公開画面 |
| resources/js/Components/LinksLauncher/LinksLauncherView.tsx | 共通背景・説明・入力・表示方式の切替と、方式間で共通の描画用Props |
| 同ディレクトリのLinksLauncherSingleView.tsxとLinksLauncherCarouselView.tsx | 表示方式ごとの配置と演出。カルーセルのstage・矢印寸法測定と、件数・寸法変化時の配置更新を行い、選択・回転状態は変更しない。リンク・素材・遷移先の選び直しはしない |
| 同ディレクトリのlinksLauncherCarouselLayout.ts | DOMに依存しないカルーセル配置計画と、角度からの位置・球appearanceの算出 |
| 同ディレクトリのuseLinksLauncherNavigation.tsとLinkSelectionVisual.tsx | 方式に共通のリンク選択・履歴置換・遷移と、選択画像・静止画・アイコンの表示 |
| 同ディレクトリのuseLinksLauncherCarouselRotation.ts | 現在の回転角と回転の向きから、描画に使う連続した角度を管理 |
| resources/js/Hooks/useLinksLauncherHistory.ts | 履歴項目ごとの到着印・遷移元・再読込復元とTOPとの重複判定 |
| resources/js/app.tsx | Inertiaの初期履歴への書き込み前に生URLのquery・hashを保持し、履歴監視と初期互換訪問の待機処理を接続する |
| resources/js/Components/ProjectHub/projectSelectInitialization.ts | 初期Pageが `Projects/Select` の場合に、初回navigate完了まで旧一覧の互換訪問を待機する |
| resources/js/Pages/Projects/Select.tsx | 旧一覧URLと段階URLの互換入口。旧一覧は実URLを検査して最新Portfolio propsを取得し、段階URLは段階画面を構成する |
| app/Http/Controllers/Portfolio/PortfolioProjectEntryController.php | Portfolio本体と旧作品IDを共通入力へ変換 |
| app/Support/Portfolio/PortfolioLinksLauncherDefinition.php | 初期UUID・定義9項目・実URL・素材対応 |
| database/seeders/PortfolioLinksLauncherSeeder.php | 初期定義の反映・明示UUIDの論理削除 |

URL解決はLinkDestinationUrlResolverに対するLinksLauncherDestinationUrlResolverとPageDestinationUrlResolverのポリモーフィズム。前者は取得済みUUIDからnamed routeを生成、後者は保存URLを返す。DBを再取得しない。未設定・削除先はNULL。page URLはルート相対またはHTTP(S)を許可し、制御文字・バックスラッシュ・プロトコル相対・他schemeを返さない。

## リンクごとのボタン設定（段階導入）

一覧の初期表示とは別に、所属するLinkの `link_key` ごとに次の項目を独立して扱う。設定表・一括取得・型・素材選択・公開propsと両Viewの共通描画・往路のPageTransition接続・復路設定の履歴保存・画面内の戻る操作までを実装。

| 設定項目 | 値と役割 |
|---|---|
| `shape` | `sphere`・`square`・`card`・`none`。未指定は既存の外観、`none` は枠やガラス装飾なし |
| `content_type` | `icon`・`text`・`both`。未指定は既存の自動選択 |
| `button_label` | ボタン専用の文字。NULL・空文字・空白のみの場合は解決済みタイトルを使用。説明欄のタイトルは変更しない |
| `forward_effect_id`・`return_effect_id` | 開く方向と戻る方向の登録済み効果を別々に指定。各遷移内のIN・OUTとは別。効果だけでは外観を変えない |

公開リンクを読む前に `link_button_settings` のMigrationを適用する。`link_key` は `links.link_key` を参照する主キーで、設定は1リンクあたり0〜1行。各項目はNULLを許容する。論理削除時は保持し、物理削除時は連動削除する。rollbackでは設定表とその値だけを削除するため、先に取得側を旧版へ戻す。

所属・表示・論理削除の条件で確定したリンクのUUIDだけを使い、設定を1回で取得する。0件なら設定を読まない。設定のないリンクも元の順序で残し、未知の形状や内容はその項目だけ未指定として扱う。往路は登録済みの `fade` だけを `linkList.links[].forwardEffect` に渡し、Launcher宛てでは復路の `fade` を独立に `returnEffect` に渡す。未設定・未知値とPage宛ての復路設定は省略する。球体色は `sphere` を明示すれば選択画像があっても割り当てる。ほかの形状を明示した場合は割り当てず、形状未指定では内容の明示により選択画像を使わない場合も含め、選択画像がないリンクに割り当てる。

公開Portfolio入口で内部リンクを開くときだけ、その訪問のIN・OUTに往路の効果を使う。現行の `fade` は既定と同じ。入口の色・画像、汎用入口の演出OFF、動き軽減、外部リンク、HTMLへのフォールバックは維持する。選択変更・TOP・履歴復元にはリンクの往路設定を適用しない。

形状だけを指定した場合は、既存の選択画像と静止版を維持して指定した形の中に表示する。表示設定がある場合は `displayValues.button` に `shape`・`content`・解決済みの `label` を渡す。未設定・効果のみ・旧履歴ではこの項目を省略できる。文字の指定だけでは内容の種類は切り替えない。

内容未指定では有効な選択画像を優先し、その場合だけ静止版も解決する。画像が使えないとき、または `icon`・`both` 指定時は、アイコン画像、Lucide名、標準のLinkの順に選ぶ。明示した内容に選択画像やその静止版を混ぜない。`text` は画像とアイコンを使わない。素材パスの検査と未対応Lucide名の代替表示は従来どおり。

両Viewは `LinkSelectionVisual` で形状と内容を組み合わせる。形状のみ指定した画像は枠内で全景を保ち、画像の静止版が必要で未指定の場合はラベルを使う。内容のみを指定した場合は球形を使う。カードと四角には球形専用のガラス装飾を適用しない。シングルビューで形状または内容を指定したリンクを選択したとき、幅640px以下では隣接プレビューを矢印の上に置く。文字を省略表示してもボタンの操作名は全文を保つ。説明欄には引き続きリンクのタイトルを使う。

両Viewの受入条件として、装飾なしでも44px以上の操作領域、focus輪郭、選択状態を維持する。アイコンのみでも操作名を持ち、文字が見える場合はその文字を操作名に含める。選択と開く操作、動き軽減時の静止版・タイトルへの代替、URLなしの遷移抑止を維持する。

## DTO・素材・操作

propsはlinksLauncher、selectedLinkKey、linkList.links、navigation.topUrl。LinkDTOはlinkKey、解決済みdestinationUrl、displayValues。表示フラグ・内部ID・参照ID・生の日時・ModelをReactへ渡さず、DTOとReactで取得・再ソート・URL生成をやり直さない。
サイトTOPはサイト側のDIで指定し、現在のPortfolioでは名前付きwelcomeルートの相対URLを使う。共通本体はnavigation.topUrlを受け取り、PortfolioのURLを固定しない。TOPの指定をDB・query・referrer・履歴から推測しない。
形状・内容を指定していない場合は選択画像を最優先する。シングルビューの画像表示では球体・重ねアイコン・球体影を出さず、矩形領域にcontainで全景を表示する。カルーセルの選択画像は選択球を満たす円形clip内に中央coverで表示し、画像のcropを許容する。控えめな前面ハイライトと輪郭はカルーセル画像にだけ適用し、タイトルfallbackには適用しない。画像なしの球体では従来のsphereColor・sphereShadowColor・alpha・gradientを維持する。画像がない場合は指定色か一覧単位の補完色、アイコン画像・指定Lucide・既定Linkアイコンの順に使う。カルーセルのiconImageは約70%、Lucideと既定Linkアイコンは約80%をcontain表示する。補完タイトル・色・影・既定値をDBへ書き戻さない。
従来4作品の素材はpublic/images/links-launcher/portfolio/<作品ID>/に同梱し、各作品の既存SVG/GIF/PNGと静止版の契約を維持します。みまもりイナリの素材rootはpublic/images/mimamoriinari/links-launcher/で、icon 512px・selection 800px・background 1600×900pxの静止SVGを使い、selection/backgroundは同じ静止ファイルをposter参照にも指定します。
隣接プレビューは静止版を優先し、通常設定で静止版がなければ主画像を使う。動きを減らす設定で静止版がなければ、静止したボタンラベル（未指定ならタイトル）を表示する。
形状・内容が未指定のシングルビューでは、選択画像は矩形containで全景を保ち、説明は暗い下地で可読性を確保。シングルビューの画像なし表示は現行配色・標準球体・Lucideを使う。
選択中の説明は前面・下部の独立レイヤーに置き、作品ボタン・左右矢印の配置領域には説明量に依存しない余白を確保する。同じ画面サイズでは説明なし・短文・複数行や文字送り中の行数で操作位置を変えない。長文は改行を保った欄内の縦スクロールで全文を読めるようにし、説明欄にはキーボードでも移動できる。説明欄内のタッチ操作を作品切替へ伝播させない。
シングルビューで形状・内容が未指定の画像を選択した場合は中央画像の表示領域を広げ、矢印と隣接プレビューは従来の左右配置を保つ。中央画像を主役とし、隣接プレビューとの多少の重なりは許容する。高さの低い横向きでは従来の画像寸法を保ち、画像を縮めない。画像なしの球体選択には画像専用の寸法を適用しない。

初期表示の取得元は両入口で共通とし、`config/links_launcher.php` の `database_initial_presentation_keys` に列挙した一覧UUIDだけDBを使う。既定は空配列で、その他の一覧は従来どおり `initial_presentations` のUUID別設定を読む。公開確定後に0件の一覧を含め選択した取得元だけを1回読み、不存在・非公開では取得しない。queryで取得元や方式は変更できない。一覧本体と所属Linkはどちらの場合もDBから取得する。

DBを選ぶ前に `links_launcher_initial_presentations` のMigrationを適用する。`links_launcher_key` は一覧UUIDを参照する主キーで、一覧あたり設定行は0〜1件。論理削除では行を保持し、物理削除では連動削除する。行なし・`presentation_id` がNULLの場合もConfigを再検索しない。接続・SQLなどの取得例外は伝播する。rollback前にはDB指定を解除する。rollbackで削除するのは設定テーブルとその設定値のみ。

`Presentation::resolve` は `carousel`（3Dカルーセル）と `single`（シングルビュー）を受け付け、未設定・null・未知の値は `carousel` にする。公開propsの `linksLauncher.initialPresentation` には解決済みIDだけを渡す。Reactは初回描画からこの方式を使い、旧propsでの欠落や未知のIDは3Dに戻す。

右上の「表示方式を切り替える」で両方式を循環し、選択リンク・背景・説明・遷移先・URLを維持する。方式は同じ一覧内のReact状態だけで保持し、一覧キーの変更・再マウント・文書再読込で対象一覧の初期設定を再適用する。URL・ストレージ・到着印には加えず、ブラウザーが同じ画面を保持して復帰する動作は妨げない。表示方式の追加は共通の描画Propsを受けるComponentを `LinksLauncherView.tsx` の切替順へ加える。

カルーセルでは各リンクをstage実寸・件数・各球の表示scale・44px操作領域・矢印・focus余白から配置し、水平の間隔条件に合わせて同じ楕円上の位置を調整する。計画した配置でも角度から連続かつ周期的に位置を求める。評価対象の球中心と、従来配置で可視かつ操作できた球内の上下左右点を新しい球の重なりで塞がない。未計測時は既存CSS配置を使い、0件は配置せず、1件は中央に置く。stage・矢印寸法が変わった場合は配置だけを更新し、選択と回転角はリセットしない。正面の球はscale 1を基準に最大3.2倍へ強調し、回転時間・補間・方向・opacity、位置ごとの表示順、内側の画像・アイコンが正面を向く規則は維持する。球・矢印・focus outline・説明欄の操作領域を確保する。角度間隔の条件が収まらない場合も球の極端な縮小を防ぎ、前方表示と前後ボタンによる選択を保つ。球の視覚サイズが44px未満になる場合も、操作ボタンは44px以上を保つ。前後操作は指定方向、非選択球の操作は現在の角度から近い方向へ回す。非選択球の選択は履歴置換1回で遷移せず、中央到着後の選択球の操作で既存遷移を実行する。動きを減らす設定では中央位置に即時反映し、画像の静止版規則は両方式で共通とする。カルーセル矢印のcontrast調整はカルーセルに限り、シングルビューへ波及させない。
一覧内の選択変更は履歴置換、内部URLの行き先へは同一タブで履歴追加。公開Portfolio入口の外部URLは別タブで開き、汎用入口の外部URLは従来どおり同一タブで開く。URLなしはpointer・Enter・Spaceで遷移しない。中央focusを維持し、左右キー・前後ボタン・左右swipeを使う。縦scrollや操作ボタンを奪わない。
同一originはInertiaで開き、当該GETに対応する正常なHTML応答だけ通常の文書遷移へ切り替える。visitごとの識別値・元URL・応答形式を照合し、他の通信へ干渉しない。購読は応答処理・終了・取消・画面破棄時に解除する。
独立した段階選択には、履歴の有無や進入元にかかわらず「作品一覧へ」を表示する。`projectNavigation`が組み立てる `/portfolio/links-launcher?project=<作品ID>` へ遷移し、既存のPortfolio入口で対応作品を選択して中央操作へfocusを戻す。各作品から段階へ戻る既存URLと `Projects/Select` のPage名は維持する。旧一覧内での段階開閉と旧一覧への画面内復帰はなく、段階選択URLを新規表示・履歴復元した場合にこの独立画面を表示する。
公開一覧の「TOPへ」はサイト指定のリンクとして、直開き・公開0件・タイトルと説明なしでも表示する。到着印の遷移元が `navigation.topUrl` と同じ場合は履歴の「戻る」を表示しない。START直後・選択変更・再読込・履歴復帰でもTOPとの重複を抑える。異なる遷移元への「戻る」はhistory.back()を使い、TOPと併存する。有効な旧到着印に遷移元がない場合は既存の「戻る」を維持し、推測でTOP由来と扱わない。各リンクにキーボードfocusと既存の戻るに相当する操作領域を確保する。
履歴印はInertia remembered stateとその項目のURLで判定し、履歴長・referrerだけでは判断しない。実応答のbeforeUpdateで遷移元を取得し、同じPageのnavigateとsuccessを組にして履歴追加と到着印の保存を認定する。初期表示・先読み・履歴復帰だけで新しい印を付けない。選択変更の履歴置換とreloadでは、戻るの表示有無から独立して現在の有効な印と遷移元を引き継ぐ。同じURLでも別の履歴項目へ印を移さない。対象Pageの判定と起動時の接続はapp.tsxに置き、共通HookへPage名を持たせない。
Launcher間でリンクを開いたときだけ、その操作の応答Pageと遷移元・宛先を照合し、追加に成功した到着印の `origin` に元一覧の `sourceLauncherKey`、実際に選んだ `sourceLinkKey`、当時の `returnEffectId`（`fade` または `null`）を保存する。動き軽減時も同じ扱いとする。URLから起点を推定せず、同じ宛先への別操作や多段の履歴を区別する。取消・失敗・別応答・末端Pageへは引き継がない。選択置換、再読込、版更新後の再取得では同じ項目の有効な起点だけを引き継ぎ、旧キーではURLと遷移元URLだけを読み、起点が欠けた履歴や不正な値でも既存の戻る判定は維持する。
元一覧のPageTransitionが有効で、実リンクに復路の `fade` があるときは、その色を `origin.returnColor` に保存する。画面内の「戻る」だけが現在の履歴項目からこれを読み、遮蔽後に `history.back()` を1回実行する。対応するpopstateと復帰先のURL・一覧・選択リンクの描画を確認してから遮蔽を解除する。同一画面の背景更新は操作を維持し、割込み・不一致・移動不能時は再試行せず解除する。履歴追加と新規visitは行わない。元一覧OFF・設定なし・動き軽減・旧履歴では通常の戻りを使う。ブラウザ標準の戻る・進む、末端Pageは演出を開始しない。
reload前の印は元の履歴項目のURLへ厳密に照合する。最新の公開Pageが同じ一覧・queryを指す場合は、Inertia初期化前にURLだけをブラウザーの元の表記へ整合させ、query順の違いによる履歴追加を防ぐ。queryのキー順と符号化の差だけを許容し、値・同名キーの順序・件数・異なる明示fragmentは一致と扱わない。最新のpropsとasset versionは保持する。
asset version更新からの復帰は、旧・正式URLのいずれも最新の公開応答を使う。対応する置換GETのbeforeUpdateでは、Inertiaが自動コピーした現行・旧到着印を応答の保存状態から除き、無関係な保存値は保持する。元の履歴項目・印・再取得・公開応答の厳密な照合に成功した場合だけ、元の遷移元を含む印を再保存する。正規化後のURLが不一致の旧印と偶然一致しても、その印を有効にしない。

旧GIF・PNGは既存の画像参照との互換のため保持する。初期定義の画像参照を変更しても、既存Linkの保存済み参照は自動更新されない。新しい素材の配布と既存データへの参照適用は別工程で扱う。 選択アニメーションの連続的な滑らかさとループ境界の実画面評価は未確認。

## 初期データと削除

初期定義のUUIDを入口・互換対応・Seederで共有し、毎回生成しない。現行Portfolio定義は従来8件にみまもりイナリを加えた9件です。全Portfolio Seederは定義の9件を順に処理し、削除済みを含め同じUUIDで照合します。内容不変なら保存せず、削除済みを自動復元せず、定義からの欠落を削除命令にしません。新品の空DBでは全9件を初期化できます。既存DBへみまもりイナリだけを追加するときは、既存値を再設定する全Portfolio Seederを使わず、専用Seederを明示実行します。専用Seederは `DatabaseSeeder` や既存Seederから自動呼び出しされません。
削除はDefinitionのDELETED_LINK_KEYS / DELETED_LINKS_LAUNCHER_KEYSへUUIDを明示（初期空）。Seederへ値として指定した場合も未削除の対象だけを論理削除し、既に削除済みの日時・所属を再実行で変えない。管理画面・外部API・Queue・Job・Schedulerは追加しない。

## 検証と適用

[テスト正本](../testing.md)・[コマンド正本](../operations/command-registry.md)に従う。

- tests/Feature/LinksLauncher/LinksLauncherSchemaTest.php: 制約・UUID・削除境界。
- tests/Feature/LinksLauncher/ShowLinksLauncherTest.php: HTTP・props・所属・順序・状態・URL・補完・両入口のサイトTOP注入と差し替え。
- tests/Feature/LinksLauncher/PortfolioLinksLauncherSeederTest.php: 従来の初期8項目・素材・再実行・明示削除。
- tests/Unit/LinksLauncher/InitialPresentationTest.php: 設定取得・例外・方式IDの解決と公開状態別の取得回数。
- tests/Unit/LinksLauncher/LinkDisplayResolverTest.php: 一覧単位の補完色・指定色の保持・画像の除外。
- resources/js/Components/LinksLauncher/linksLauncherCarouselLayout.test.ts: 指定された低いstageの5条件と実測したstage高の組み合わせで操作点遮蔽条件を検査し、評価対象の球中心と従来配置で可視・操作できた球内上下左右点の維持、単調・周期的なC1位置写像、微小resize、0/1件と球appearanceを確認する。
- resources/js/Components/LinksLauncher/LinksLauncherView.test.tsx: 指定初期表示・既定カルーセル・方式切替と保持範囲・球の直接選択と回転終了・空と循環・入力とfocus・素材と静止版・通常HTML遷移と他通信への非干渉・購読解除・サイト指定TOPと履歴の戻るの重複判定・説明欄へのキーボード到達と可視本文・タッチ操作の分離を検査する。カルーセルでは最大scale 3.2と回転途中のscale、従来のopacity、実画像へのmodifierと静止fallback、シングルビューへのmodifier非適用、未計測時のCSS配置と同一計測の安定性、回転中resizeでの角度・選択・focus維持、single時の計測解除と遅延通知の無効化を確認する。
- Browser確認: カルーセル画像の円形clip・cover・控えめな光沢、球とiconの寸法、stage配置・focus・44px hit area、単件中央表示、矢印とシングルビューcomputed styleへの非波及を確認する。0/1/2/8/9/12/13/15/20件と既存の80/24条件を確認する。低stageの条件では、8件・約95.8pxと約79.8pxの各stageで3/4/6/7番、9件・約78.8pxで4番、13件・約79.8pxで7番、15件・約82.045pxで6番の球中心を実クリックし、選択先が一致して意図しない遷移がないことを確認する。代表的な可視球内点でも操作可能であることを確認する。12件では両隣の球の中央クリックで選択だけが切り替わり、意図しない遷移がないことを確認する。20件で矢印を一巡して全項目を選ぶ確認は別に行う。タイトル・説明が折り返すstage高でも同じ操作条件を確認し、中心への直接操作に制約があれば記録する。
- resources/js/Components/LinksLauncher/LinksLauncherView.navigation.integration.test.tsx: 実InertiaでSTART・選択置換・一覧A→B→A・同URLの別項目・戻る／進むと、API Discovery Hubの3段階往復・対応作品とfocusを通常表示／動き軽減で検査。
- resources/js/Hooks/useLinksLauncherHistory.test.tsx: アプリ内到着・直開き・先読み・置換・履歴復帰・購読解除。
- resources/js/Hooks/useLinksLauncherHistory.integration.test.tsx: 実Inertia・固定HTTP応答で、表示とブラウザ相当の履歴項目への保存を区別して検査。
- resources/js/Hooks/useLinksLauncherHistory.reload.integration.test.tsx: 実Inertiaの再初期化で、選択変更済みの同じ履歴項目の遷移元・TOP重複抑制と履歴件数を検査。
- resources/js/Hooks/useLinksLauncherHistory.reloadReordered.integration.test.tsx: 実appの再読込で、最新応答のquery順が変わっても、最新の選択・focusと元のURL・fragment・遷移元・同じ履歴項目を保つことを検査。
- resources/js/Components/ProjectHub/projectNavigation.test.ts: 旧一覧URLの有効・不正query、hash、重複、未知keyと段階URLの判定・退避先を検査。
- resources/js/Components/ProjectHub/ProjectSelectView.test.tsx: 7作品の段階画面、「作品一覧へ」、17段階の順序と行き先を検査。
- resources/js/Components/ProjectHub/ProjectSelectView.integration.test.tsx: 実InertiaとProjects Pageで、旧Page・propsからの一覧取得、作品選択と中央focus復元、段階とログの導線を検査。
- resources/js/Components/ProjectHub/ProjectSelectView.stage-counts.test.tsx: 7作品の段階数を検査。
- resources/js/Hooks/useLinksLauncherHistory.legacy.integration.test.tsx: 実Inertiaで旧Page・props・到着印、同じURLの別項目、各不一致、選択・focus・履歴件数・旧非公開画面を検査。
- resources/js/Hooks/useLinksLauncherHistory.stale.integration.test.tsx: 実app.tsxから異なる新旧asset versionの履歴復帰・旧／正式URL再取得・最新公開状態・遷移元の復元と、正規化後の応答に一致する不正な旧印の拒否・他の保存値の保持を検査。
- 既存ProjectHubのPHP・React: 旧入口と作品URLの回帰。

初回作成Migrationは履歴識別子を保つため、既存basename `2026_11_23_000000_create_links_lanchar_tables.php` を維持する。内容と通常のdownだけを正式名へ揃え、配布する追加の改名Migrationは作らない。

適用前にMigration履歴と実スキーマを照合する。未適用環境では初回から正式名で作成する。旧名で適用済みの環境は、このファイルを再実行しても改名されない。データ・制約・採番・全Migration履歴を保持する環境専用の改名手順を別途使い、履歴の付け替えやDB初期化で済ませない。ローカル専用の処理・バックアップ・検証fixtureを本番配布へ含めない。混在スキーマや履歴不一致は変更前に停止する。

全Migrationと起動の検証は隔離した空DBで行う。既存DBで全Migration・fresh・refresh・resetを検証目的に実行しない。旧DBの検証は固定旧版から作った別のfixtureで行い、新規作成後と同じ最終スキーマ、全保存値、論理削除、画像prefix更新、途中停止からの明示再開、再実行時の無変更を照合する。画像参照は削除済み行を含む限定prefix更新とし、通常Seederで日時を書き換えない。

以下は適用先に応じたMigrationとSeederの操作例です。production Seederは本人が担当し、本番適用は別確認・別権限で行います。みまもりイナリの専用Seederは実DBへ未適用です。

### 新品の空DBを初期化する場合

全Portfolio定義9件を登録します。Migration未適用なら先に次のMigrationを実行します。

```sh
docker compose exec php-fpm php artisan migrate --path=database/migrations/2026_11_23_000000_create_links_lanchar_tables.php --step
docker compose exec php-fpm php artisan db:seed --class=PortfolioLinksLauncherSeeder
```

### 既存DBへみまもりイナリだけを追加する場合

既存値を再設定する全Portfolio Seederは実行せず、専用Seederを明示します。これは実DBへまだ実行していません。

```sh
docker compose exec php-fpm php artisan db:seed --class=MimamoriInariPortfolioLinkSeeder
```

専用Seederは単一transactionでLauncher行をlockし、既存8件の存在と所属、新規UUID・URLの衝突を確認します。新規Linkの追加条件は、既存の公開中・未削除行すべてでpriorityが非NULLかつ9未満であり、priorityとupdated_atの両方が一致する完全同順位の組がないことです。priorityの負値・0も条件を満たします。非公開・削除済み行のpriorityはこの判定から除外して保持します。新規LinkとPageの2件だけをINSERTし、旧行のUPDATE・削除・復元はしません。既存の本作Linkが定義どおりなら、末尾条件を再判定せず無変更で終了します。MySQLのURL列はunique制約ではなく、並行writer不在の確認も必要です。SQLiteの隔離テストだけでは実DBのlock動作を証明しません。適用前後の照合と実DB確認は別工程です。

upは新規3テーブル、downは逆順に削除。MySQL DDLはautocommitのため、失敗時は部分適用を確認してから復旧を判断する。投入後のrollbackはデータを失うので自動実行しない。本番の環境・適用手順は別確認で、Seederは本人が担当する。
Browserの描画・履歴・モバイルはコードと単体テストだけでは合格としない。組込みBrowserの観測、Formal Browser evidence、本人確認を区別し、未取得を成功扱いしない。
