# 都市別記事を並行改修する際のCIと公開

2026-12-06確認。都市ごとの調査・原稿・画像作業とPR検証は並行できる。本番公開は既存の `github-pages-production` グループで直列に処理する。

## CIの起動と同時実行

- `Validate content` はPR、`main`へのpush、手動実行、週次実行で起動する。作業ブランチへのpush単独では起動しないため、各都市のドラフトPRを早めに作る。PR更新時のpush／PR二重実行をなくし、既存の全検証ステップを維持する。
- concurrencyのキーはworkflow名・event名・PR番号。同じPRの新しい実行だけが古い実行を停止し、別PRには影響しない。PR以外は `run_id` を使うため、`main`・手動・週次の実行を新たに直列化しない。
- PlaywrightのCI `workers: 1` は一つのジョブ内の設定で、別都市PRの同時実行数ではない。変更範囲の判定に失敗した場合や40ファイル・24画像・12URLを超えた場合は、選択的CIが全体テストへ切り替わる。これらの判定や画像容量・表示品質の検証は削除しない。
- 全体テスト成功だけで新しい都市の表示を確認したとは扱わない。当該都市の日英ページをPC・タブレット・スマホで確認し、画像・番号・地図リンク・料理表・クレジットと横はみ出しを点検する。スクリーンショットと失敗traceの保存は3日、画像一覧は7日を維持する。

## 作業の分離と統合

1. 各都市は別branch・別worktreeまたは別cloneで作業する。同じcheckoutを別タブから切り替えない。ローカルブラウザ検証のportと出力先も分ける。
2. 着手前・push前・マージ直前に最新mainと未完PRを確認し、同じ記事の二重改修を避ける。都市固有の画像名・記録ファイルを使い、共通registryや写真クレジットでは担当記事の項目だけを編集する。共通部品の変更は重複実装せず、他PRと調整する。
3. 競合する原稿・registryを統合してから標準ビルドで共通生成物を再生成する。古い検索indexや生成HTMLを丸ごと採用して他都市の更新を消さない。最終headのCI成功を確認してマージする。
4. 公開は固定concurrencyと最新mainの再確認を維持する。この処理は本番サイトだけでなく `german-audio-store` への書き込みも扱うため、都市ごとに別の公開グループへ分割しない。音声生成の費用上限・移行条件も変更しない。
5. 本番manifestを、実際に成功した最新deploymentのSHAと照合し、対象URL・画像・変更内容を確認する。その後に別都市の変更も公開された場合、最新公開SHAが自分のmerge commitを祖先に含み、対象の変更も公開されていればよい。自分の古いmerge SHAに戻すための再公開・巻き戻しはしない。新しい公開に置き換わった古い待機runを、必ず再実行する必要もない。

## GitHub側の上限

この変更はGitHubの契約上限やAPI制限を解除するものではない。公開repositoryの標準GitHub-hosted runnerは無料だが、同時job数はプランに依存する（Free 20、Pro 40、Team 60）。GitHub-hosted jobの上限は6時間。現在の契約・残量を確認せず「無制限」「必ず追加費用なし」と説明しない。大型runnerや保存枠の拡張など有料変更は行わない。

GitHub Pagesの公開サイトは1GB以下。10 builds/hourのsoft limitは、このrepositoryのようなcustom Actionsによる公開には適用されない。APIとartifact/cache保存には別の上限がある。通常の認証済みユーザーのREST API枠は5,000回/時、Actionsの `GITHUB_TOKEN` は通常1,000回/時/repositoryで、認証種別による例外とsecondary limitsもある。複数タブから短い間隔で同じCIを繰り返し問い合わせず、rate-limit応答では指定された待機時間を守る。

一次資料：[Actions limits](https://docs.github.com/en/actions/reference/limits)、[Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)、[Concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)、[Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)、[REST API limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)。
