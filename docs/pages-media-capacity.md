# GitHub Pages 容量・画像分離運用

目的：GitHub Pages 本体を 1,000,000,000 bytes 以下に維持する。900,000,000 bytes から警告し、上限超過時は公開を停止し現行本番を保持。教材音声の MP3 は再生成・再圧縮せず、永続ストアとステージ済みファイルの SHA-256 を全件照合する。本体 DNS、広告プレビュー、Univita、GCP 請求や音声移行の許可設定は変更しない。

## 初回セットアップ（認証はオーナー承認必須）

- Cloudflare Pages Free、独立した静的画像プロジェクト `jconnect-media-germany`。R2・Workers Functions・有料契約なし。Cloudflare Git 連携の権限は当該リポジトリだけ。既存の広告プレビュー用 token/project は絶対に流用しない。
- 固定画像スナップショット用の専用 Git ブランチを作り、Cloudflare Pages の production branch に指定する。Build command `test "$(git rev-parse HEAD)" = ef17f017aa5b414751d17f8b2042e95157b6a866 && node scripts/pages-media.mjs snapshot`（初期固定 SHA。スナップショット更新時のみ明示変更）、Build output directory `_media`、Framework preset None。PR/main は Cloudflare に自動公開しない（preview builds を無効にする）。`_media` に公開済み WebP と manifest と index/404 だけを作る。音声、HTML 教材、管理画面、環境変数や秘密情報はコピーしない。
- `content/quality-baselines/pages-media.json` は固定した origin と manifest SHA-256。これはローカル作成時の値なので、**初回本番移行前に** `node scripts/pages-media.mjs verify --all` で実際の HTTPS 応答を全件バイト照合する。CF Free の 20,000 ファイルと 25 MiB/ファイル制限を超える snapshot は生成しない。
- 本体のビルド・既存 SEO 検証後に、ステージ済みの画像のみ選択的に offload する。対象は明示参照があり、固定 manifest と完全一致する `assets/images/events` と `assets/images/living` 配下 WebP。元の Git ファイルは残し、未参照・相対/曖昧参照・SVG 内参照・SNS メタデータ参照・変更された画像は保護する。新しい画像はローカルのまま。画像の URL は選択したものだけ鏡の HTTPS URL へ書換。既存の画像 URL への直接外部リンクは別途移行計画が必要（GitHub Pages 側は HTTP リダイレクトを設定できない）。本体 DNS の変更は前提としない。
- 初回は画像の全件 HTTP/SHA-256 検証、実ステージ容量、SEO、画像と拡大表示、日英記事、PC/スマホの固定教材再生を確認し、承認後のみ main をマージする。旧公開を残して失敗を診断する。

## 定期運用

manifest・ミラー検証スクリプトを変更した PR は `Verify Pages media snapshot` で全件の HTTP/SHA-256 検証を実行する。日常の記事変更はこの全件照合を新規起動しない。

本番ビルドは固定 manifest の SHA-256 と画像バイトを照合し、offload 対象の実 HTTP 応答をサンプリング。manifest 不一致・応答不正・音声 SHA 不一致・総容量超過なら公開しない。Cloudflare 独立静的サイトに Functions は追加しない。固定スナップショットは自動で更新しないため、日々の main push が Cloudflare の build quota を消費しない。容量の余裕が減ったときは、古い画像を残したまま新しい静的スナップショットを検証し、新しい pinned manifest に切り替えてから本体公開。既存 URL の付替えは別途互換性を確認する。

```
node scripts/pages-media.mjs snapshot
node scripts/pages-media.mjs audit --site _site --manifest _media/media-manifest.json
node scripts/pages-media.mjs verify --all
node scripts/verify-pages-audio.mjs _site /path/to/german-audio-store
node scripts/report-pages-size.mjs _site --enforce
```

料金・上限参照： https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits 、 https://developers.cloudflare.com/pages/platform/limits/ 、 https://developers.cloudflare.com/pages/functions/pricing/ 。
