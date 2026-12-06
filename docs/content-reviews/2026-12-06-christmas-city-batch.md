# XMAS-CITIES-20261206 — 8都市の統合・公開

BATCH: XMAS-CITIES-20261206
ROLE: INTEGRATION_AND_PUBLICATION
STATE: COLLECTING

## 担当と公開条件

この記録はノイス、ニュルンベルク、フランクフルト、シュトゥットガルト、ドレスデン、ミュンヘン、ベルリン、ハンブルクの都市別成果をまとめる統合担当の台帳。都市担当は調査・原稿・画像・日英・表示・検証を行い、本担当が検証済みheadを統合ブランチへ取り込んでレビュー・再検証・公開を行う。

編集・実装・最終headの検証後のmainマージ・本番公開は依頼で承認済み。都市PRをmainへ個別にマージせず、統合PRから公開する。追加費用・外部への連絡・権限変更はこの作業に含めない。

## 開始時点の確認

- 開始main: `6f7581d0b05d835a36b0aafa34ee04957860ea10`。
- PR #668（重複CI削減）のmerge `69c17efe72cccf68d0aa1be4fb7ca23224b545cf` をmainに確認。既存の検証・公開concurrencyをそのまま利用する。
- 開始mainの [Validate content](https://github.com/J-Connect-Global/j-connect-global/actions/runs/47641997363) と [Deploy GitHub Pages](https://github.com/J-Connect-Global/j-connect-global/actions/runs/47641997347) はsuccess。
- PR #669 のデュッセルドルフの写真・観覧車①への番号変更を保持する。
- アーヘン #667 は別タブの担当。ケルン・デュッセルドルフ・アーヘンをこの8都市の未完分として二重改修しない。これらの新しい公開版は最新mainから取り込む。
- ドレスデンは既存 #641 を都市担当が継続。旧 #624 を別成果として重複マージしない。

## 都市別受け渡し台帳

以下のheadは2026-12-06に再確認した観測値であり、受入済みSHAではない。`TESTED_HEAD`、最終headのCI、日英6画面、公式情報と画像の根拠がそろった後に受入結果を更新する。

| CITY | ID | 担当PR | 観測head | 担当状態 | 受入TESTED_HEAD | 統合・6画面・公開 |
| --- | --- | --- | --- | --- | --- | --- |
| neuss | E039 | [#677](https://github.com/J-Connect-Global/j-connect-global/pull/677) | `138efccd44d6ba89b1091ff6bb8853c3173849fd` | WORKING | 未確定 | 未実施 |
| nuremberg | E023 | [#674](https://github.com/J-Connect-Global/j-connect-global/pull/674) | `ed08518e73a02f1eca2112095e5aa53394d70d50` | WORKING | 未確定 | 未実施 |
| frankfurt | E030 | [#673](https://github.com/J-Connect-Global/j-connect-global/pull/673) | `db3c7f9d46929393d9c1beef8e3e5572d55e73e7` | WORKING | 未確定 | 未実施 |
| stuttgart | E031 | [#671](https://github.com/J-Connect-Global/j-connect-global/pull/671) | `4d5ee24b1b0e165e7428d907673d2244eaec38b8` | WORKING | 未確定 | 未実施 |
| dresden | E032 | [#641](https://github.com/J-Connect-Global/j-connect-global/pull/641) | `a8b94984d8bc351abe6bc83adbeef961e605abe4` | WORKING | 未確定 | 未実施 |
| munich | E035 | [#672](https://github.com/J-Connect-Global/j-connect-global/pull/672) | `a55dffd6fca5a755878590c07a5acb7e12bffaed` | WORKING | 未確定 | 未実施 |
| berlin | E036 | [#675](https://github.com/J-Connect-Global/j-connect-global/pull/675) | `c307e17f295bbbc43e9b1ae835acb69428578135` | WORKING | 未確定 | 未実施 |
| hamburg | E037 | [#676](https://github.com/J-Connect-Global/j-connect-global/pull/676) | `3e766ac12ebe9ba35940a9bdad6789a073a477d8` | WORKING | 未確定 | 未実施 |

## 受入と競合解消

1. 都市PRの `BATCH`、`CITY`、`ARTICLE_ID`、`STATE: READY_FOR_INTEGRATION`、40桁の `TESTED_HEAD` を照合する。取り込み直前に現在headとTESTED_HEADが一致していることを確認する。
2. READY表示だけで合格としない。差分、最終headのCI、公式原典・対象年、写真の作者・利用条件・撮影年・加工記録、日英PC・タブレット・スマホ6画面を確認する。
3. 可能な限り都市commitの祖先関係を保持する。registryはID別、写真台帳は写真別、地図はcity別に統合する。共通設定・見出しaliasは最新mainと各都市追加の和集合を保つ。
4. `COMPACT_CHRISTMAS_GUIDES` はbuilderだけでなくvalidator側にもあるため、双方の登録を確認する。共有renderer・CSS・JSの同じ変更を重ねて適用しない。
5. 原稿・registryを統合してから標準ビルドを実行し、生成HTML・検索index等を再生成する。古い都市ブランチの共通生成物を全体採用しない。
6. 統合後に担当PRが更新された場合も追加commitの内容と再検証を確認する。未検証の変更を古いREADY表示のまま公開しない。

## 統合後の検証

- `npm run build`、`npm run validate`、metadata後退検査、`git diff --check`、変更範囲に応じた既存CI。
- 対象8都市の日英16URLについてPC・タブレット・スマホ計48画面を実際に確認する。全体suiteがケルンだけを確認しても対象都市の代わりにしない。
- 画像読み込みと同ページ内拡大、番号・主名称・地図pin、Google Mapsリンクと44px操作領域、写真クレジット、料理表とAI注記、上部操作、横はみ出し、翻訳を確認する。
- 他都市の写真・名称・番号・利用条件の混入、年なしタイトルと年月版、元の公開日、開催シーズンと撮影年の区別を確認する。
- 最終headのCI成功後に統合PRをマージし、固定production concurrencyによる公開を確認する。

## 公開確認

成功deploymentと本番 `deployment-manifest.json` のSHAを照合し、各対象の日英URL、地図・写真・CSS、改修内容が実際に配信されることを確認する。後続の別PRが公開済みなら、最新公開SHAに本統合mergeが祖先として含まれ、対象内容が保持されていることを確認する。古いSHAへ巻き戻す再公開は行わない。

現時点では8都市とも担当作業中。内容・権利・CIの実在するブロッカーが出た場合は対象と理由を記録し、公開可能な成果から統合を完了する。関連PR・Issueの完了整理は、自分が内容と公開を確認した対象だけに行う。


## 受け渡し前に完了した作業

- 最新main `14529cd652f4049d43ef2f6bb49e488aaf08220e` のAachen #667と #670を統合基盤へ取り込み済み。統合checkpoint `98507dbed07ac25d51ec504bd1a4a8153687bc78` のValidate contentはsuccess。
- 7都市の一次情報・日英・写真条件を独立照合し、作業中候補に表示補正を重ねた隔離プレビューを作成。結果と補正事項は[独立レビュー記録](2026-12-06-christmas-city-integration-source-review.md)へ記載した。
- 統合側の実装はhero全景保持、目次の大きな上下移動への追従、Frankfurt/Dresdenのtablet表幅。標準build/validateと目次の既存・追加回帰検査は成功。検証基準・容量上限は変更していない。
- Munich②の初版写真3サイズ、日英credit、撮影年不明、再確認日を反映した隔離プレビューも用意した。候補の採用前なので都市原稿として本統合ブランチへは取り込んでいない。
- 8都市とも担当PRはWORKINGで、READY_FOR_INTEGRATIONと確定TESTED_HEADは未到着。受入都市0件、mainへの都市mergeと新規公開は未実施。
- StuttgartとHamburgは担当headのCI検査に修正が必要。Neussは本文等が未完成で地図verification不一致もある。これらの具体的な箇所は独立レビュー記録へ残した。

受入可能な完成版が届いたら、当該headの差分とCIを照合し、上記の共有変更・旧anchorを統合してから最終headの検証と本番確認を行う。
