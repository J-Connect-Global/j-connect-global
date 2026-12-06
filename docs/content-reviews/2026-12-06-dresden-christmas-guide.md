# E032 ドレスデン：2026年12月版の改修・引き渡し記録

- BATCH: XMAS-CITIES-20261206
- CITY: dresden
- ARTICLE_ID: E032
- 対象PR: [#641](https://github.com/J-Connect-Global/j-connect-global/pull/641)
- 対象slug: `dresden-striezelmarkt-2026-guide`
- 担当範囲: 調査・原稿・実写真・日英同期・表示検証・PR準備。mainへの統合・公開はバッチの統合担当が行う。

## 既存作業と公開版の継承

PR #641 の旧head `b023b6ca4071add57986cbccb8205a3f03748ebc` と旧PR #624 の `4ce3d3b5eb4f33a0585193158846488dc6b6b1c5` を確認。12月3〜5日の一次情報照合、開幕日の来場時間16:00を旧募集PDFの16:30へ戻さない訂正、工房・テーマ日・2026年の23mツリーの説明を引き継いだ。旧#624を別途二重マージしない。

ケルンとデュッセルドルフの現在公開ページ・最新mainを参照し、既存のコンパクトな記事ヘッダー、操作列、Google Mapsピン、見出し強調、料理カード、同一ページ内の画像拡大を利用した。今回のPRはドレスデンを独立して公開するものではない。

## 原稿と日英同期

5会場を①シュトリーツェルマルクト、②ノイマルクトの市、③中世のクリスマス市、④アウグストゥスの市、⑤冬のイルミネーションの順に紹介。各見出しの直下に会場固有の実写真を置き、営業時間・食・買い物・向いている人・滞在目安を追加した。⑤のスケートは同じ会場内の体験として扱う。

日程・時間の早見表と年末年始表で、③のアドベント期とRauhnächte、②③④の休業日・短縮営業を分けた。12月5日のStollenfestは終了済みと明記し、巨大シュトレンの行進・切り分けの文化的説明を残した。1434年の市、シュトレン保護協会の1474年・1491年の説明、金色の6桁番号付き認証シール、14.62mのピラミッド、くるみ割り人形・Schwibbogen・Pflaumentoffelを維持した。

原稿とregistryの `last_verified` は、今回原典を再取得して確認した範囲に基づく2026-12-06。`published_at: 2026-11-01`、ID、slug、canonical、既存URL、主会場の `event_date: 2026-11-25〜2026-12-24` は保持。次回確認日はクリスマス後の営業を見直す2026-12-23。表示改修日や写真撮影日と事実確認日を混同していない。

英語は同じ原典と例外日を共有し、自然な英語へ訳した。新しい記事タイトル・要約の関連記事カードや一覧への波及も、Dresden由来の参照文字列だけを同期する。

## 写真と料理

実写真7点の原典、作者、個別のライセンス、撮影日を示すEXIF、元画像と加工後のSHA-256、寸法、加工内容は [写真記録](2026-12-06-dresden-photo-sources.json) に保存。公式観光素材も調査したが、DML-BYの完全な利用条件を確認できなかった候補は採用していない。

| 写真 | 撮影年 | 作者 | 条件 |
| --- | --- | --- | --- |
| Altmarkt全景・hero | 2009 | LH DD/Dittrich（Sylvio Dittrich）、© LHD/Dittrich | CC BY-SA 3.0 |
| ①雪のグリューワイン屋台 | 2023 | Dietmar Rabich | CC BY-SA 4.0 |
| ②Neumarkt | 2025 | Leonhard Lenz | CC0 1.0 |
| ③Stallhof | 2025 | Leonhard Lenz | CC0 1.0 |
| ④Augustusmarkt | 2026 | Bybbisch94 | CC BY-SA 4.0 |
| ⑤Winterlichter | 2025 | Bybbisch94 | CC BY-SA 4.0 |
| ⑤スケート | 2023 | Bybbisch94 | CC BY 4.0 |

Heroは歴史的な全景写真として撮影年を表示し、2026年の配置写真とは案内していない。①は屋台の細部を写す構図で、heroと同じ全景を重ねない。本文とheroは元の全構図・比率を保持し、OGだけを1200×630へトリミング。最大幅1440px、写真22ファイルの最大容量351,394 bytes。各写真の480w・768w版と出典リンク・作者・ライセンス・加工表示を付けた。

料理は実際の提供を一次情報で確認した6品。Dresdner Christstollen、Handbrot、Kräppelchenの3点を共通の背景・光・正方形比率で新規生成。Thüringer Bratwurst、Glühwein、Gebrannte Mandelnは既存共通画像を再利用した。[料理画像記録](2026-12-06-dresden-food-illustration-sources.json) にプロンプト・出力寸法・ハッシュ・提供根拠を保存。料理表は4列、スマホは既存のカード表示、AI注記は末尾の1回。Pflaumentoffelは縁起物として工芸・土産に分類した。

## 地図と旅程

既存の地理データとAIの建物イラストを組み合わせた日英地図を維持。5ピンの座標・投影位置は変更せず、①の日本語名を省略しない表示に合わせ、Dresdenの主催者リンク・確認記録を更新した。地図のOSM帰属表示と拡大操作を保持。④はエルベ川北岸、⑤は中央駅側の南にあり、徒歩コースは⑤→①→②→③→④など位置に沿って構成する。

## 共有ファイルの変更範囲

- `content/registry/events.json`: E032のみ。
- `content/article-photo-credits.json`: Dresdenの既存出典1件へ新ファイルを追加し、採用したDresdenの新出典6件を追加。他都市の項目は保持。
- `content/christmas-maps/venues.json`: `city=dresden` のみ。地図検証manifestもDresdenのJA/EN行のみ。
- `scripts/build-content.mjs` / `scripts/validate-content.mjs`: 既存のcompact対象集合へDresdenのslugを追加。他都市の登録を保持。新しいhero表示CSSがキャッシュに残る旧版へ戻らないよう、既存CSSのクエリーを `20261206-dresden` へ更新。
- `assets/css/cologne-guide.css`: Dresdenのhero画像パスに限定した3:2の枠を追加し、元写真の屋台・人を共通の横長枠で切り落とさない。ほかの都市の表示を保持。
- 英語の共有一覧・関連記事辞書: E032の新タイトル・要約等の参照キーのみ追加。
- 生成HTML・検索index・sitemap: 標準buildで同期。元の原稿や台帳を古い生成ファイルで上書きしない。
- `scripts/browser-tests/dresden-guide.english-edition.mjs`: 既存3プロジェクトで日英のレイアウト・写真・地図・料理・同一ページ内拡大を検証する専用テストを追加。CI workflow・品質ゲートは変更しない。

## 検証記録の置き方

最終headの `npm run build`、`npm run validate`、CIの実行結果・run URL・40桁 `TESTED_HEAD`、6画面の目視記録はPR本文へ集約する。結果を追記するためだけに検証後のソースheadを変えない。

専用ブラウザテストはJA/EN × PC（1440×1000）・タブレット（768×1024）・スマホ（360×800）の6画面を対象とし、header・venue・map・food・full・map-lightboxをCI artifact `browser-test-results` へ保存する。6画面の自動合格とスクリーンショットの目視は別に確認する。最終コードを変更した場合はCIと必要な画面を再確認し、PRの `TESTED_HEAD` を更新する。

## 情報の実在する限界

[一次情報記録](2026-12-06-dresden-official-sources.md) に採用根拠と相違を残した。③の金曜課金開始時刻は公式ページ間で表現が違うため時刻を推測しない。②④⑤の一般入場料、乗り物の料金や子ども体験の年齢・予約条件は、確認できた内容以上に断定しない。③の入浴体験は12月6日時点の完売表示を反映。徒歩・滞在時間と総予算は編集部の計画目安であり、公式の所要時間・確定料金とは分けている。
