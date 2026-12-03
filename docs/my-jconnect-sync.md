# My J-ConnectのGoogleログイン・端末間同期

公開サイトは既存のGitHub Pagesを使う。任意ログインだけを専用Supabase Freeプロジェクト（Frankfurt / eu-central-1）のAuthとPostgreSQLで扱う。既存のApps Scriptと公開用Sheetsへの同期・公開データ取り込みは行わない。組織をFreeのまま維持し、有料プラン、追加容量、有料機能を使う際は事前承認を得る。

## 検証環境の接続

1. Free組織で専用プロジェクトを作る。アカウント削除がプロジェクトのAuth利用者を削除するため、別アプリとの共用は避ける。
2. SQL EditorまたはCLIから `supabase/migrations/202612030001_my_jconnect.sql` を適用する。既存ユーザーのある別プロジェクトでは実行しない。標準のSupabase Auth・Data APIを使用する。APIに公開するスキーマに `my_jconnect` を追加しない。
3. Supabase AuthenticationのProvidersでGoogleを設定する。Google CloudのWebアプリ用OAuthクライアントに、Supabaseが表示する `https://<project-ref>.supabase.co/auth/v1/callback` を承認済みリダイレクトURIとして登録する。Google Client ID / SecretはSupabase側に設定する。メール、電話、匿名ログインなど使用しない認証方法は無効にする。Googleをテスト公開にしている期間はテストユーザーを登録する。
4. SupabaseのSite URLに検証サイトのオリジン、Redirect URLsにそのオリジンの `/assets/my-jconnect-auth.html` を正確に登録する。本番用は `https://j-connect-global.com/assets/my-jconnect-auth.html`。コールバックは解析なし、PKCEを使用する。
5. 検証サイトの `assets/data/my-sync.json` にプロジェクトURLと**公開用**キーを設定する。形式は `{"url":"https://<project-ref>.supabase.co","publishableKey":"sb_publishable_..."}`。secret、service_role、DBパスワード、Google Client Secretは配布しない。`{}` の場合は端末内保存のみ有効になる。公開前にデータ処理条件、処理地域、国外移転、運営者連絡先、ログ・バックアップ保持の実設定をプライバシー案内と照合する。

本番配信では、GitHub Actions のリポジトリ変数 `MY_JCONNECT_PUBLISHABLE_KEY` に専用プロジェクトの公開用キーを設定し、Pages を再デプロイする。生成時に本番配信用の設定ファイルに書き込まれる。変数が空の場合はゲスト利用のみになる。

## データの扱い

- 第1回の連携で、そのブラウザにあるゲストの2種類の配列を非破壊で取り込む。同じタスクID・記事URLは重複させない。同期済みの同一項目と削除記録を優先する。元の配列はログアウト後も使え、同じブラウザで別アカウントに自動転送しない。
- 未送信の編集はアカウント別に追記する。編集ごとに異なるキーを使い、サーバーの確認を端末に保存してから送信済み分だけ取り除く。同じ編集の再送は冪等。別フィールドの編集は両方保持し、同じフィールドは観測済みの時刻を反映した論理時計、同値はUUIDで解決する。削除された世代への古い編集は無視し、明示的な再追加時に新しい世代を割り当てる。
- PostgreSQL側でリビジョン一致を条件に変更行だけを更新する。競合時は最新状態を再取得して未確定編集を再適用する。変更のないポーリングと成功した書き込みの応答は本文を省略する。同期は編集・復帰・再接続時、表示中は約30秒間隔。容量・回数の制限時は端末に保持して間隔を空ける。
- RPCには所有者IDの引数がない。Supabaseが検証したJWTの利用者IDと有効なセッションの組をDB側で確認する。テーブルは非公開スキーマ内、RLS有効、ブラウザロールへの直接アクセスなし。本人削除はAuthと同期データを一つのトランザクションで消去する。
- Myページを一度オンラインで開くと、Service Workerは公開HTML・必要な配布ファイルだけをキャッシュする。ログイン中のデータは端末側のアカウント別ストレージに保持する。共有端末ではログアウトし、先に未同期データを同期またはJSONに書き出す。

## 検証

`npm ci`、`npm run build`、`npm run validate`、`npm run test:browser` を実行する。SQL検証は実際のマイグレーションをPGlite上で適用する。ブラウザ試験は独立したPC・スマートフォン設定、実際のSDK・PKCE、同じテストDBを使う。Googleによる認証とSupabase Authのトークン発行はテスト用応答に置き換える。

外部接続の受け入れ確認では、設定済みHTTPS検証サイトをPCと実機スマートフォンで開き、同じテスト用Googleアカウントでログインする。保存記事の追加、期限と完了の別端末編集、機内モードでの編集と他端末からの削除、再接続での収束、ログアウト後のゲスト表示、テストアカウント削除後の他端末の失効を確認する。別のテストアカウントからデータを取得できないことも確認する。

SDKはnpmの `@supabase/supabase-js@2.120.0` の公式UMD配布物と同梱ライセンスを使用している。

[Google認証の公式手順](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [無料枠と料金](https://supabase.com/pricing) · [リージョン](https://supabase.com/docs/guides/platform/regions) · [データ処理条件](https://supabase.com/legal/dpa)
