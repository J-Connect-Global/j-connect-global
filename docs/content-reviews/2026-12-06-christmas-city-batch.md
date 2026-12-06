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

以下のheadは着手確認時点の観測値であり、受入済みSHAではない。`TESTED_HEAD`、最終headのCI、日英6画面、公式情報と画像の根拠がそろった後に受入結果を更新する。

| CITY | ID | 担当PR | 観測head | 担当状態 | 受入TESTED_HEAD | 統合・6画面・公開 |
| --- | --- | --- | --- | --- | --- | --- |
| neuss | E039 | [#677](https://github.com/J-Connect-Global/j-connect-global/pull/677) | `4af2a847a9821fdc7c06f317d5a45dd225b87c71` | WORKING | 未確定 | 未実施 |
| nuremberg | E023 | [#674](https://github.com/J-Connect-Global/j-connect-global/pull/674) | `1016e12a9de1358d460844e1820b2e12501a97d6` | WORKING | 未確定 | 未実施 |
| frankfurt | E030 | [#673](https://github.com/J-Connect-Global/j-connect-global/pull/673) | `a3d49e3baaea0470935ff459153b1b771406b297` | WORKING | 未確定 | 未実施 |
| stuttgart | E031 | [#671](https://github.com/J-Connect-Global/j-connect-global/pull/671) | `9be60e37f8d70c1febd614248cd9fc17f91939dc` | WORKING | 未確定 | 未実施 |
| dresden | E032 | [#641](https://github.com/J-Connect-Global/j-connect-global/pull/641) | `b023b6ca4071add57986cbccb8205a3f03748ebc` | WORKING | 未確定 | 未実施 |
| munich | E035 | [#672](https://github.com/J-Connect-Global/j-connect-global/pull/672) | `58613e058fc1cfe4537ecc6733fcdbbe948387ac` | WORKING | 未確定 | 未実施 |
| berlin | E036 | [#675](https://github.com/J-Connect-Global/j-connect-global/pull/675) | `91d60088725a7bcfad8984dbb9e56351a3aa97bd` | WORKING | 未確定 | 未実施 |
| hamburg | E037 | [#676](https://github.com/J-Connect-Global/j-connect-global/pull/676) | `af6bb40a5d4ec3d4447206ce9577b350d37346f3` | WORKING | 未確定 | 未実施 |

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
