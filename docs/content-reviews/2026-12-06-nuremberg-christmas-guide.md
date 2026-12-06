# ニュルンベルク E023：2026年12月版の改訂・検証記録

BATCH: XMAS-CITIES-20261206  
CITY: nuremberg  
ARTICLE_ID: E023  

PR: https://github.com/J-Connect-Global/j-connect-global/pull/674

最新の `STATE`、`TESTED_HEAD`、最終headのCI・6画面確認結果はPR本文を正本とする。以下は改訂内容と再検証方法の記録であり、未実施のCI・目視結果を先取りして記載しない。

## 担当範囲

`nuremberg-christkindlesmarkt-2026-guide` の原稿、日英同期、写真、既存表示部品の適用、検証、PR準備を担当する。mainへの統合・本番公開はバッチの統合・公開担当が実施する。

## 着手時の確認

- 2026-12-06のmain `6f7581d` を独立cloneへ取得。PR #668の並行作業向けCI設定を含む。
- 同都市の未完PR・同名作業ブランチは検索時点でなし。
- 現稿は①中央広場の歴史・開幕に偏り、②〜⑤の写真と具体的な訪問情報が不足していた。
- 既存heroのファイル名は `photo` だがAI画像。実写として転用しない。
- 既存の地理データに基づく日英地図、5会場の番号、FrauenkircheとSt. Sebaldのlandmark区分を維持する。
- `published_at: 2026-10-30`、記事ID・slug・公開URL・保存記事の識別子を維持する。
- push前のmain `14529cd`（#667アーヘン、#670ドイツ語トップの更新を含む）を取り込み、共有設定は和集合、写真台帳と英訳はキー単位で統合。原稿とregistry統合後に標準buildで生成物を再作成した。

## 公式情報の確認と編集判断

2026-12-06に35件の一次資料を確認。URL・対象年・本文から採用した情報・競合情報・確認できない項目は [official-sources.json](2026-12-06-nuremberg-official-sources.json) に記録した。検索結果の抜粋だけで当年情報を確定していない。

| 番号 | 会場 | 2026年の会期 | 主な例外 |
| --- | --- | --- | --- |
| ① | Hauptmarkt | 11月27日〜12月24日 | 通常10〜21時、12月24日は14時終了 |
| ② | Hans-Sachs-Platz | 11月27日〜12月30日 | 12月24日10〜14時、25日休業、26〜30日11〜20時 |
| ③ | Rathausplatz | 11月27日〜12月23日 | 通常10〜21時 |
| ④ | Original Regional・St. Sebald | 11月27日〜12月23日 | 通常10〜21時、4屋台の生産者が交代 |
| ⑤ | Feuerzangenbowle・Fleischbrücke | 11月27日〜12月31日 | 曜日別通常時間と12月24日以降の特別時間を分離 |

⑤は観光局の恒常的な施設ページと時間が食い違ったため、主催者の2026年案内を採用し、2026年公式プログラムとも照合した。大晦日の「18時からOpen End」を、翌1月も通常開催するという意味に広げていない。

Christkindの定例来場は12月1〜23日の火〜金、②14:30・①15:00。②の30日までの営業と区別した。11月27日の開幕口上は終了済みとして過去形に変更し、開催中の音楽・子どもの体験へ案内する。1678年は最古の現存記録であり創設年の確定ではない。2028年の350周年と整合させ、1628年・400周年へ戻していない。

入場の一律無料、全工作の無料、統一Pfand額、大晦日の予約条件を未確認のまま断言しない。子どもの郵便局の無料訪問・願い事の手紙の発送は2026年の博物館案内に限定して記載。Talerは額面5ユーロ10枚を45ユーロ、①〜④が公式の利用対象、⑤は対象一覧にないと説明した。飲食の予算と徒歩・滞在時間は編集部の計画例と明示する。

Lorenzkirche駅の工事とGaleria経由の地上アクセス制約、Rathaus仮停留所を反映。`last_verified` は実際に確認した上記旅行情報に基づき2026-12-06へ更新し、次回確認を12月23日に設定した。日英・E023 registryの確認日と本文を揃えた。

## 写真・イラスト

個別の原典、作者、利用条件、撮影日の根拠、加工、原画像・出力のhashは [photo-sources.json](2026-12-06-nuremberg-photo-sources.json) に記録した。新規の実写5枚は元画像と最終WebPを目視確認した。

| 用途 | 写真の内容と年代 | 権利・採用判断 |
| --- | --- | --- |
| hero | 赤白の屋根とFrauenkircheの夜景全景。撮影年不明 | © Florian Trykowski。CTZのPresseportal配信写真に個別の編集利用許諾。CCではない |
| ① | Lebkuchen屋台、2023年12月5日 | DALIBRI / Wikimedia Commons / CC BY-SA 4.0 |
| ② | 子どもの市の回転木馬、2022年12月12日 | DALIBRI / Wikimedia Commons / CC BY-SA 4.0 |
| ③ | 姉妹都市市場、2023年12月5日 | DALIBRI / Wikimedia Commons / CC BY-SA 4.0 |
| ⑤ | 川辺の大鍋・炎・屋台、撮影年不明 | © CTZ Nürnberg / Kristof Göttling。主催者のプレス用無償転載表示に基づく編集利用。原画像の焼き込みクレジットも保持 |
| 歴史節 | 既存のRauschgoldengel、2023年 | 既存DALIBRI / CC BY-SA 4.0の写真と台帳を保持。Christkind本人の写真としない |

heroの配信年2025、⑤のファイル名の2023を撮影年として扱っていない。①〜③は個別ページとExifの撮影日時が一致。本文写真は追加トリミングなしで元の広がりを保持し、1440×960・768×512・480×320を用意した。heroのOGだけ1200×630へ切り抜き、教会の尖塔を保持し作者表示を追加。新規実写16ファイルの最大は392,134 bytes。

④の公式実写は見つかったが事前許諾が必要なため採用しなかった。AI生成の会場イメージを明示し、実際の2026年の配置写真と誤認させない。生成根拠と加工は [regional-illustration.json](2026-12-06-nuremberg-regional-illustration.json) に記録。CTZ Mediathek一般規約と、今回使うPresseportalの個別許諾を混同していない。⑤の見本誌送付は依頼表現であり、外部連絡・見本送付は行っていない。

料理は6点の4列形式。名物の3本入り小型ソーセージパン、丸いLebkuchen、Feuerzangenbowleを新規生成し、Glühwein・Kinderpunsch・Gebrannte Mandelnはケルンの既存共通素材を再利用した。[food-sources.json](2026-12-06-nuremberg-food-sources.json) に公式の形状・内容の根拠と生成記録を保存。料理表の最下部にAI注記を1回表示し、Zwetschgenmännleは工芸品として本文へ分離した。

## 表示・地図・日英同期

ケルンの既存compact guide、番号付き会場見出し、4色Google Mapsピン、料理表、ライトボックスを再利用。共有CSS・JSは変更しない。短い日英タイトル、2026年12月版、4操作、12月の季節タグを適用した。①〜⑤の見出し直下に会場写真または明示した④AIイラストを置いた。

既存地図の描画方式、5番号、会場座標、川・橋・教会・駅のlandmarkを維持。⑤の日本語ラベルを本文と同じ「フォイヤーツァンゲンボウレ」に揃え、2行に分けて孤立した末尾文字を防いだ。`map_revision_date` を追加し、ニュルンベルクの日英画像・検証JSON・manifestの該当2件だけを更新。`test-christmas-maps` は22言語別地図、124マーカーについてドリフト0.1m以内・重なり/はみ出しなしで合格した。

英語は新本文、写真説明・権利表記、モデルコース、確認不能事項を翻訳。関連記事カードに使われる短いタイトル・summary・hero altの3項目だけを共有辞書に加え、他都市の辞書を編集していない。専用ドイツ語記事は日英とも `learn-german/christmas-market-phrases/` へ接続。TTS生成なし。

## 共有ファイルへの差分

- `content/registry/events.json`：E023のみ。
- `content/article-photo-credits.json`：ニュルンベルクの新規実写5件のみ追加。既存の全項目を保持。
- `content/christmas-maps/venues.json`：nurembergの⑤ラベルと改訂日のみ。検証manifestは同市の日英2件のみ。
- `scripts/build-content.mjs` / `scripts/validate-content.mjs`：`COMPACT_CHRISTMAS_GUIDES` に自分のslugだけ追加。
- `content/english/shared.json`：E023の関連記事カードに必要な3文のみ追加。
- 検索index、sitemap、日英記事・events一覧・関連記事リンクのHTMLは標準buildで再生成。別都市の原稿・metadataは編集しない。

## 検証と引き渡し

必須コマンドは `npm run build`、`npm run validate`、地図検証、metadata回帰チェック。最終headでは既存のSelective CI判定と品質ゲートをそのまま使用する。PR本文に各結果とCI run URLを記載する。

専用テストは `scripts/browser-tests/nuremberg-guide.english-edition.mjs`。日英それぞれ1440×1000、768×1024、360×800の計6画面で、上部・地図・料理表・全体のPNGを保存する。12テストで5会場の対応、44px操作領域、写真クレジット、1200×630 OG、公開日の維持、料理の4列/モバイル表示、注記位置、全画像読み込み、ページ内拡大・Escape・フォーカス復帰、リンク先、横はみ出しを検証する。

この作業環境はPlaywrightのChromium取得がネットワーク制限のHTTP 403になったため、ローカルでブラウザ検証が成功したとは扱わない。GitHub CIでブラウザ検証を実行し、該当headのスクリーンショットを取得して6画面を目視する。完了後だけPR本文を `READY_FOR_INTEGRATION` にし、確認した40桁 `TESTED_HEAD` と証跡を記載する。

ローカルの `npm run build` は最新main取り込み後に成功。`npm run validate` は内容・写真・地図・レイアウト・静的サイトなどのチェックを通過したが、配信用 `_site` の複製で共有作業領域の空き容量不足（ENOSPC）により停止した。未完成の自分の `_site` のみ削除し、総合検証の成功判定は最終headのGitHub CIで行う。品質ゲート・容量制限を変更していない。新規画像はGitのindex登録後に再buildし、新hero/OGを完全一致で確認する専用ブラウザテストも追加した。

mainへの統合・本番公開は別担当へ引き渡す。この都市PRからのマージ・公開は行わない。
