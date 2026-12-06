# E030 フランクフルト：表示・地図・画面検証の記録

## 共有実装への適用

`scripts/build-content.mjs` と `scripts/validate-content.mjs` の既存コンパクト表示対象へ `frankfurt-christmas-market-2026-guide` だけを追加した。既存のケルン・デュッセルドルフの登録は維持。共通JavaScript・公開workflow・CI品質ゲートは変更していない。共通CSSにはFrankfurtのRoßmarkt縦写真だけを最大520pxにする6行を追加し、Aachenの縦写真ルールを維持した。

既存の `#会場マップと番号一覧` と `#2026年の開催情報` は、改訂後の会場地図と開催表へつながる非表示aliasを自都市だけに追加した。利用者の保存記事ID・slug・公開URLは変更していない。

## 承認済み地図の目視

日本語・英語の `assets/images/events/christmas-maps-2026/frankfurt-christmas-map-2026-{ja,en}.webp` を実際に開いて確認した。どちらも1440×1100pxで、①〜⑥の重複・欠落・日英番号の不一致はない。

- ③ハウプトヴァッヘが北、④ロスマルクトはその南西。
- ⑤シュトルツェ広場は③の南東、②パウルス広場の北西。
- ②は①レーマーベルク広場の北西、⑥マイン川沿いは①の南側・マイン川北岸。
- 建物の図像は模式的で、追加会場番号を持たない。⑥Mainkai/Fahrtorは1番号のまま。
- 番号・日本語・ドイツ語・英語は判読でき、ラベルの重なりは見られない。北向き表示・縮尺・OSM帰属を保持。

既存の地理検証JSONには各点のOSM参照、投影、座標、画像SHA-256、重なり・文字はみ出し検証の結果がある。今回の画像目視はこの記録の再測量や新しい現地確認を意味しない。地理データとAI建物素材を合わせた現行図の制作方法に合わせ、本文のOSM/ODbL注記を維持する。

## 記事固有のブラウザ検証

`scripts/browser-tests/frankfurt-guide.english-edition.mjs` は既存Playwright設定のdesktop / tablet / mobileの3プロジェクトで日英を対象とする。

- 短いH1、2026年12月版、上端のAI方針リンク、11月タグの除去、4操作とPC/タブレットの1行配置、冒頭の余白。
- canonical、Article構造化データ、元の公開日、1200×630pxのOG実画像とメタデータ。
- ①〜⑥の順番・日本語名・ドイツ語名・見出し直下の画像・画像ごとの出典とライセンス。
- 地図リンクと座標、公式ピン、44px以上の操作領域・読み上げ関連付け、地図の日英対応と1440×1100px寸法・OSM帰属。
- 食品6品・4列、Bethmännchenのアーモンド3つの説明、食品と人形の区別、モバイルの画像とテキスト配置、表最下部のAI注記。
- クリスマスマーケット専用ドイツ語の内部リンク、英語の翻訳漏れ、全記事画像のdecode、目次リンク、旧アンカー、ページ横はみ出し。
- 地図・会場写真・heroの同一ページ内拡大、Escape・閉じる操作、フォーカス復帰、別タブが開かないこと。閉じるボタン全体がvisual viewport内にあること。

各画面で `frankfurt-{ja,en}-{project}-{header,map,food,full}.png`、拡大確認で `map-lightbox` / `photo-lightbox` を既存のtest output/artifactへ保存する。6画面のスクリーンショット目視と最終headのCI結果は、親担当が取得後に本記録または改訂記録へ追記する。

## 初回の実施状況（後続の確認は下記）

- `node --check scripts/browser-tests/frankfurt-guide.english-edition.mjs`：成功。
- `git diff --check`：成功。
- 地図2枚の目視：実施。
- ローカルChromium / Chrome実行ファイル：見つからず。Playwrightのキャッシュにはブラウザ本体がない。
- ブラウザテストの実行・6画面スクリーンショットの目視・最終CI：原稿完成後の確認待ち。未実施を合格扱いしない。

## ローカル実行環境の補足調査（2026-12-06）

標準の `npx playwright install chromium` を実行したが、`cdn.playwright.dev` の Chrome for Testing 149.0.7827.55（Playwright Chromium v1228）のダウンロードが HTTP 403 で失敗した。ブラウザキャッシュに当該実行体はなく、これは記事のテスト失敗ではなく実行環境の取得失敗である。

別の既存QA環境に入っていた無償の `@sparticuz/chromium` 158.0.0 の圧縮実行体を、この都市専用の一時ディレクトリへ展開した。実行体は `/workspace/scratch/e70e59dcbb5c/frankfurt-browser-runtime/chromium`、報告バージョンは Chromium 158.0.8127.0。`ldd` で依存ライブラリの欠落がなく、Noto Sans CJK JP等の日本語フォントも確認した。Playwrightの `chromium.launch({ executablePath, headless: true })` による起動・バージョン取得・終了が成功した。追加の起動フラグ、共有設定の書換え、品質ゲートの変更、追加課金は行っていない。この時点では記事へアクセスせず、記事テストも実行していない。

この実行体はローカルの6画面確認の代替環境として使えるが、CI標準の149系ブラウザとは版が異なる。最終headの通常GitHub Actions CIを別途実行し、その結果とスクリーンショットを確認する必要がある。ローカル代替環境の成功を標準CIの成功として扱わない。

GitHub連携の `github_download_workflow_artifact` で、Frankfurt作業runの小さい `inline-image-inventory` ZIP（artifact ID 15984943747、32,322 bytes）を取得し、返された一時download URLからローカル保存・ZIP内容の読取まで成功した。画像を含む `browser-test-results` も同じAPIで取得できる経路がある。既存workflowの同artifact保持期間は3日であり、取得時は対象runのhead SHAと一致させる。今回の接続確認用ZIPは画面検証の証拠ではない。

## 記事の画面確認

ローカルの初回12テストはすべて成功した。日英それぞれdesktop1440×1000、tablet768×1024、mobile360×800のheader・map・food・fullと、地図/写真lightboxを取得した。日本語は親担当、英語は独立レビュー担当が実画像を開き、全体と等倍cropを確認した。本文画像・Google Mapsボタン、料理表の4列/スマホカード、AI注記、操作列、写真④の原比率、⑤のピンクの実写、⑥の2020年2月/会期外表示、出典、関連リンクを点検した。ページ横はみ出し・欠落・文字化けは見つからなかった。

目視指摘から、⑤の写真captionを夜の風景という限定から中立な装飾説明に修正した。①のaltも旧市庁舎・ツリーという写る内容へ合わせた。金管節の従来の広場写真は教会自体を写さないため、回廊と尖塔・市場を写すChabe01の2025年実写へ変更した。これらの修正後も記事12テストがすべて成功した（1.6分）。英語の3画面では新写真・caption・credit・演奏日時・家族AI注記を等倍cropで再確認し、欠けやはみ出しがない。日本語の最終出力は通常CIの画像でも確認する。

要素単体のfoodスクリーンショットではstickyのサイトheaderが上端に写る場合があるため、full-page画像の等倍cropで表全体を確認する。テストにはfull-page画像と対応するセクション座標JSONの出力も含めた。footerの遅延読込画像もdecodeしてから最終fullを取得する。

最終headの通常GitHub Actions CIと画像artifactはPR #673本文でrun URL/IDとともに記録する。初回のローカル158系での成功と、CI標準149系での成功は別々に扱う。

最終コミットでは座標JSONを実ファイルへ保存してartifactに含める処理を追加した。この証跡出力だけの変更も通常CIで実行し、記事・CSSの表示は同じ成果を対象とする。
