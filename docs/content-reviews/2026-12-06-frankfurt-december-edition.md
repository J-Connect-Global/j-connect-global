# E030 フランクフルト：2026年12月版への改訂

BATCH: XMAS-CITIES-20261206
CITY: frankfurt
ARTICLE_ID: E030

進行状態・最終CI・40桁の `TESTED_HEAD` は [PR #673](https://github.com/J-Connect-Global/j-connect-global/pull/673) の本文を正本とする。本記録は原稿・実装とローカル検証の記録であり、PRのREADY表示を先取りしない。

## 担当範囲と取り込み元

この都市の調査・原稿・写真・日英表示・検証とPR準備を担当する。mainへの統合・本番公開は [バッチの統合PR #678](https://github.com/J-Connect-Global/j-connect-global/pull/678) の担当が行う。

開始時のmainは `6f7581d0b05d835a36b0aafa34ee04957860ea10`。未完PRとブランチを調べ、フランクフルトの重複作業はないことを確認し、編集記録の最初の実差分でdraft PRを作成した。PR #668の並行CI改善と #669のデュッセルドルフ最終版を含む。その後、#667アーヘンを含む最新main `14529cd652f4049d43ef2f6bb49e488aaf08220e` を取り込み、共有登録・alias・写真台帳を和集合として統合した。

## 改訂内容

短い表示タイトル「フランクフルトのクリスマスマーケット完全ガイド」と小さい「2026年12月版」を採用。重複していた開催情報を冒頭の早見表へ整理し、上端のAI方針リンク、季節タグ、4操作、既存動画導線は完成済みの共通表示を使う。元の公開日 `2026-11-01`、E030、slug、公開URL、保存記事の識別子は保持した。

| 番号 | 会場 | 写真の特色 |
| --- | --- | --- |
| ① | レーマーベルク広場（Römerberg） | 旧市庁舎・ツリー・屋台の2024年実写を継続 |
| ② | パウルス広場（Paulsplatz） | 教会と明るい屋台、2025年 |
| ③ | ハウプトヴァッヘ（Hauptwache） | 高層ビルと星の照明、2025年 |
| ④ | ロスマルクト広場（Roßmarkt） | ピラミッドと高層ビル、2026年。縦構図を維持 |
| ⑤ | シュトルツェ広場（Rosa Weihnacht / Friedrich-Stoltze-Platz） | 鮮やかなピンクのツリー、2024年 |
| ⑥ | マイン川沿い（Mainkai / Fahrtor） | 対岸からの川辺実景、2020年2月・市場会期外と明記 |

建物を会場と別番号にせず、⑥も分割しない。会場の紹介は番号順、全6エリアのモデルコースは④→③→⑤→②→①→⑥。移動と滞在を区別し、時間・予算は編集部の計画目安と明示した。既存の日英地図は番号と位置関係を目視・公式図照合のうえ維持し、OSM/ODbLとAI建物素材の説明を残した。`content/christmas-maps/venues.json` のFrankfurtは変更不要。

Bethmännchenを中心とする食品6品の4列イラスト表を作成。Bethmännchenは各菓子に縦半割りアーモンド3片、温かいApfelweinは澄んだ金色として生成・目視した。共通のソーセージ、Reibekuchen、ナッツ、Glühwein画像は再利用。プラムとクルミの人形は求愛の贈り物・土産に分離。料理の価格列を置かず、Pfandと滞在予算を別に説明する。ドイツ語は既存G032への正しい日英リンクを利用し、音声生成は行っていない。

金管演奏の紹介には旧ニコライ教会の回廊と尖塔が分かる2025年の実写真を追加した。演奏中の写真とは記載しない。Mainkaiの工作・船・乗り物を2026年の時間・参加条件別に説明し、権利未確認の公式工作写真は採用せず、カードと王冠栓マグネットのAIイラストで補った。

## 事実確認と判断

2026年12月6日に当年の観光局・主催者・自治体・交通事業者の原典本文を確認した。`last_verified`、registryのreview日、本文の確認日を同期。表示改訂日 `updated_at` も同日だが、日付を更新した根拠は下記の調査記録に分けて残した。次の見直し日は市場終了後の2026年12月23日。

- 通常市場は11月23日〜12月22日、月〜土10〜21時・日11〜21時。Rosaは別途主催者の同時間を確認。
- 旧ニコライ教会の通常金管演奏は水・土18時。終了済み開幕式と混同しない。
- Mainkaiは工作5€／無料メニュー、無料船の公演・開場時刻・オンライン予約不可・満員時の扱いを公式から区別。
- Paulskircheのアート展は観光局の12月20日とBBKの12月21日が不一致。主催者BBKを採用し、本文にも相違を明記した。
- 12月24日までの投影と当日の鐘を、市場12月22日終了から分離。空港からの移動や乗り継ぎ余裕を一律に断定しない。
- 文化説明の1838年頃・1393年・プラム人形の伝承は歴史資料として扱い、過年度料金を2026年へ転用しない。

原典の対応・相違は [公式情報記録](2026-12-06-frankfurt-official-sources.md)、写真ごとの作者・原典・個別条件・撮影年・加工・SHA-256は [写真記録](2026-12-06-frankfurt-photo-sources.md) と [JSON](2026-12-06-frankfurt-photo-sources.json)、料理生成は [生成記録](2026-12-06-frankfurt-food-illustration.json) を参照。

## 共有ファイルの差分

- `content/registry/events.json`：E030のみ。既存の補助キー `image_url`・caption・credit・next_review も実際の原稿へ同期。
- `content/article-photo-credits.json`：Frankfurt7レコードの追加のみ。最新mainの既存項目を保持。
- builder / validator：Compact登録へ自slugを追加。既存Cologne・Düsseldorf・Aachenの登録を保持。
- builder：既存の `CHRISTMAS_GUIDE_SECTION_ALIASES` へFrankfurtの旧開催表・地図アンカー2件を追加。写真CSSの更新URLはFrankfurtだけに適用。
- `assets/css/cologne-guide.css`：Roßmarktの縦写真だけ最大520pxにし、元の縦横比を維持する6行。
- EN辞書の他記事変更はE030を参照するラベル・要約・hero altのみ。別都市の本文は編集しない。
- 生成HTML、日英検索index、hub、sitemapは原稿とregistryを統合した後の標準buildで再生成。別都市の記事HTML差分はE030の関連記事ラベルだけ。

## 検証と受け渡し

`npm run build`、`npm run validate` は成功。標準の静的品質ゲート、写真クレジット、画像容量、地図、SEO、全日英360/360ルートの検証を変更していない。`node scripts/check-content-metadata-regression.mjs --base-ref origin/main` と `git diff --check` も成功した。

記事固有のPlaywrightは日英×desktop1440×1000、tablet768×1024、mobile360×800の6画面に対し、表示と同一ページ内画像拡大の計12テスト。初回12件は成功し、写真説明・教会写真の調整後の再実行も12件すべて成功した（1.6分）。スクリーンショット・補足環境・目視範囲は [表示検証記録](2026-12-06-frankfurt-layout-qa.md) を参照。

最終の通常CI、標準ブラウザの画像、40桁TESTED_HEAD、READY_FOR_INTEGRATIONはPR本文で記録する。この都市担当はマージ・本番公開を行わない。

## 残る実在の制約

⑥の採用実写は会期外の場所写真。2026年の工作・船上公演、金管演奏中の転載可能な記録写真は確保できず、家族企画はAI説明図、金管は教会の実写と正確に区別した。写真原典・本文・creditで撮影年を示すため、全画像を2026年の記録とは見せない。Paulskircheの公式サイト間の会期不一致も本文に残している。
