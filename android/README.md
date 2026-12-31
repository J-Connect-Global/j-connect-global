# J-Connect Germany Android候補（TWA）

既存の日英PWAをブラウザーのTrusted Web Activityから利用する候補。WebViewや独自ログイン、権限追加、データ移行は行わない。現行のサイトとPWA配布は維持。日本語トップを開き、既存のサイト言語切替で英語版も利用できる。ブラウザー実装によっては通常Custom Tabへフォールバックする。

- Android 7.0 (API 24) 以降を候補とする。
- 仮の本番package: `com.jconnectglobal.germany`。公開前に既存配布・登録との重複がないことを確認する。QAは `com.jconnectglobal.germany.qa`。
- Gradle 8.13、JDK17、SDK36、Build Tools36.0.0、公式Android Browser Helper 2.8.0。CIは公開repoの無料標準runnerでビルド・lint・QA署名検証・未署名APK/AABのみ保存。リリース署名や配布は行わない。
- `android/` はサイト配備の既存allowlist外。実Web、広告承認、DNS、Cloudflareの変更なし。

## 無料配布の順序

1. 正規CIとAndroid候補CIの合格、APK/AABのpackage・version・ハッシュを照合。実機でもQAの起動、戻る、言語、同意、My、音声・動画、外部リンク、更新を確認（エミュレーターは実機と区別）。
2. **既存Androidリリース鍵がある場合は必ず継続使用。** 初回の場合だけ、オーナーのWindowsでAndroid用鍵を作成し、安全なバックアップを持つ。広告承認用Ed25519鍵は絶対に流用しない。鍵・パスワードをGit、チャット、CIログへ貼らない。
3. オーナー側のAndroid SDKで `sign-release.ps1` を使用して未署名APKのCI SHA-256・証明書SHA-256を照合して署名する。パスワードは端末の入力時のみ。出力の `assetlinks.candidate.json` は公開証明書フィンガープリントのみ。候補のJSONを現在のサイトに勝手に置かない。
4. 新規の正式な `/.well-known/assetlinks.json` 配信は現行配備処理の隠しファイル除去・allowlistを検証した別PRで行う。正規CI・本番SHA・HTTPS JSON・同一署名の実機TWA確認後にのみ、対応する署名済みAPKとSHA-256を提供。テストキーのAPKは本番配布禁止。
5. Google Play新規登録やDeveloper Consoleの有料登録、本人確認や規約同意の代行は禁止。既存の無料PWAが即利用可能で、APK直接配布は地域・端末の開発者確認要件と安全性を確認できた場合のみ。公開配布条件を満たせなければPWAを維持する。無償でも利用者に端末の保護機能の無効化を求めない。

公式参照:
- https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities
- https://github.com/GoogleChrome/android-browser-helper
- https://developer.android.com/studio/publish/app-signing
- https://support.google.com/googleplay/android-developer/answer/6112435
- https://support.google.com/android-developer-console/answer/16604405

## 署名スクリプトの検証と配布条件（2026-12-31）

- CIではPowerShell構文と誤ったAPK SHA-256の拒否を検査する。秘密鍵を使う実署名テストではない。
- Android Developer Consoleの新規Full distributionは25 USD、Limited distributionは無料・招待した50端末まで（個人アカウントのみ）。2027年の世界展開を踏まえ、既存の確認済み開発者アカウントがない場合は無償の一般配布を保証できない。無料PWAを維持する。出典: https://support.google.com/android-developer-console/answer/16640817 および https://developer.android.com/developer-verification/guides
- Digital Asset Linksは公開証明書のSHA-256を確定してから別PRで公開し、HTTPSでリダイレクトなしのapplication/json応答を検証する。QA鍵は本番に登録しない。

## Digital Asset Links 検証（公開証明書のみ）

正式署名後に公開証明書SHA-256（APKファイルのハッシュとは別）を指定して検証する。

```powershell
node android/verify-assetlinks.mjs candidate "<公開証明書SHA-256>" "<出力先>/assetlinks.candidate.json"
node android/verify-assetlinks.mjs live "<公開証明書SHA-256>"
```

後者は別PRで正規の配信が完了してから実行する。CIは架空の証明書値を用いたfixtureで誤ったpackage・指紋・QA関連付け・リダイレクト・HTTP・MIMEを拒否するだけで、本番への関連付けを変更しない。既存の正規署名・実機TWA確認・開発者登録・一般配布の要件は引き続き必須。


## 既存 Google Play アカウントを利用する場合（追加登録料なし）

- Play Console の既存アカウントでアプリ一覧・パッケージ登録状況・本人確認状態を確認する。別アプリの公開権限は本アプリの承認を意味しない。新規有料登録や契約・規約同意の代行は行わない。
- 初回の配布経路は、同じ本番パッケージを別の署名で先行配布してしまう前に決定する。Google Play を優先する場合、Play App Signing の端末配信用証明書と AAB アップロード用証明書を区別する。Play からインストールするアプリの Digital Asset Links は **端末配信用公開証明書** を使用する。アップロード証明書や QA 証明書で代用しない。
- Play 用 AAB はオーナーの Windows / Android Studio で署名する。既存の本アプリ専用アップロード鍵があれば再利用し、なければ登録状態を確認した後に新規作成・安全にバックアップする。CI の未署名 AAB と SHA256SUMS.txt を照合する。JDK の jarsigner は AAB を署名できるが APK 用 apksigner は AAB に使わない。署名前に正規 CI と最新ソースを確認し、署名後に JDK の署名検証・公開証明書 SHA-256 を照合し、Play Console のアップロード検証も通す。鍵やパスワードを引数・チャット・ログに記載しない。
- 直接 APK 配布と Play 配布を併用する場合は端末上の署名互換性を確認する。互換性がない限り、同じパッケージを両方で公開しない。
- QA 実機試験用に CI で別 artifact `android-qa-install-only` を保存する。これは `com.jconnectglobal.germany.qa` のデバッグ署名 APK とチェックサムのみで、本番配布物ではない。CI ごとにデバッグ署名が変わり得るため既存 QA アプリを上書きできない場合がある。端末の保護機能を無効化しない。署名済み本番アプリの TWA 検証の代替にはならない。

公式: https://developer.android.com/developer-verification/guides/google-play-console / https://support.google.com/googleplay/android-developer/answer/9842756

## オフラインエミュレーターの起動試験

公開リポジトリの標準無料Ubuntu runnerのみで、Android 35のエミュレーターを使い、QA APKのインストール、ランチャー解決、Activity起動、クラッシュ有無、同一APKの再インストールと削除を検証する。ゲストの機内モードとデフォルトネットワークなしを確認してから起動するため、実サイトの表示・TWA関連付け・実機・本番署名・異なるバージョン間の更新互換性を保証しない。SDKのライセンス同意を自動化せず、環境不足なら失敗として記録する。秘密鍵・Playアカウント・本番設定は使用しない。
