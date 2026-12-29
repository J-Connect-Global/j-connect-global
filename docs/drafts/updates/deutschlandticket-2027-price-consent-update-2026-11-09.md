# N021 更新提案 — Deutschlandticketの全国説明とDB固有期限の区別（2026-11-09）

対象記事：N021「Deutschlandticketは2027年66.80ユーロへ｜DB利用者は11月30日までに確認」
正規URL：/germany/ja/events/news/deutschlandticket-2027-price-consent/
状態：2026-11-11にMarkdown本文をPRブランチで更新。生成HTML・registry・hub・search index・sitemapはCIビルド差分の反映待ち。本番main・公開サイトは未変更。

## 更新する理由

現行記事はDBの既存契約に関する11月30日の回答期限を説明している。2026年11月5日公表の連邦政府「Deutschlandticket：質問と回答」ページは、2027年1月から66.80ユーロになることに加え、多くの契約は自動調整される一方、一部の契約では利用者の同意が必要で、その場合は交通事業者が対象者に連絡すると説明している。連絡がないことだけを根拠に自動継続を断定せず、購入先の契約画面・メールも確認する。全国共通の期限と誤読されないよう、DBの期限と全国的な説明を並べて示す。

## 追加する本文案

連邦政府も2026年11月5日公表の公式FAQで、Deutschlandticketは2027年1月1日から月額66.80ユーロになると説明しています。交通事業者から継続への同意を求める連絡が届いた場合は、その事業者の期限までに手続きが必要です。一方、事業者から連絡がない場合は、新料金で自動的に継続されると連邦政府は案内しています。

したがって、2026年11月30日を全ての利用者に共通する全国一律の回答期限と考えないでください。本文で説明している11月30日はDBの対象契約に関する期限です。Rheinbahn、KVB、VRR内の別事業者、大学経由の学生向け券などは、実際の販売元から届くメール、アプリ、契約者ページの案内を優先してください。

## front matter・registry案

- updated_at: 2026-11-09
- last_verified: 2026-11-09
- next_review: 2026-11-15
- タイトル、URL、slug、canonical、公開日は維持。
- 公式出典リストへ連邦政府ページを追加。

## 追加する公式出典

- 連邦政府：Deutschlandticketの質問と回答（2026-11-05公表、価格・自動調整・事業者から連絡がある場合の同意）
  https://www.bundesregierung.de/breg-de/bundesregierung/bundeskanzleramt/deutschlandticket-2134074
- Deutsche Bahn：Deutschlandticket契約変更FAQ（DBの回答期限・契約変更）
  https://www.bahn.de/faq/pk/angebot/regionale-angebote/deutschland-ticket/vertragsaenderungen-dt

## 注意

連邦政府ページの説明は全国的な案内、11月30日はDB固有の契約手続きである。別事業者の締切を推測しない。学生向け券の例外も現行記事の説明を維持する。


## 2026-11-09 DB FAQの追加照合：契約区分とJobticketの未確認点

DBの最新FAQを再確認した結果、既存契約と新規契約の違いは明確だが、Jobticketの例外は同FAQだけでは確認できない。本文を実装する際は、次のように区別する。

| 対象 | 2027年の継続手続き |
| --- | --- |
| 2026年10月14日までにDBで購入した既存契約 | 契約者本人が2026-11-30までに66.80ユーロと追加運賃条件への同意または解約を回答。回答がなければ2026-12-31で終了 |
| 2026年10月15日以降にDBで購入した契約 | 購入時と注文確認で新価格・追加条件を通知済みのため、別途同意は不要。自分で解約しない限り新条件で継続 |
| DBのJobticket | 原則2026-11-30までに回答。2027年の月額は最大63.46ユーロから個別の勤務先補助を差し引く。勤務先が月額を全額負担し、DBとの枠組み契約を維持する場合は本人の同意不要。2026-10-15以降の注文も別途同意不要 |
| DB以外の交通事業者から購入した契約 | DBの11月30日期限を流用しない。連邦政府FAQは、同意が必要な場合は交通事業者が対象者に連絡すると説明している。事業者から連絡がない場合の扱いも、購入先の契約画面・メール・アプリで確認する |

追加で明記する実務上の注意：

- DBのFAQは、同意・解約の操作を契約者本人（注文者）が行うよう案内している。家族が利用者で、別の人が契約者なら、契約者に確認する。
- 11月30日までに回答せず終了扱いになったDB契約は、2026年12月31日まではAbo PortalまたはDB Navigatorから再有効化できる。12月31日を過ぎた後は、2027年分を新規購入する必要がある。
- DBの法人向けFAQは、2027年のJobticket月額を最大63.46ユーロ（個別の勤務先補助を差し引く前）と明記している。これは従業員の固定負担額ではない。勤務先が月額を全額負担し、DBとの枠組み契約を維持する場合は本人の同意不要。独自に一律の本人負担額を算出しない。
- DB Regioの追加運賃条件は、2027年1月1日以降の将来の価格変更について、利用者の都度同意を不要にする趣旨。今回の2027年価格・条件への既存契約者の同意手続き（11月30日まで）とは区別する。
- 2026年10月15日以降の購入に関する例外はDBのFAQに基づく。全国の他事業者の購入日・同意方法へ一般化しない。

追加する公式出典：

- DB：値上げと契約変更のFAQ（既存契約、10月15日以降の購入、11月30日、12月31日までの再有効化、Jobticketの現行補助条件）
  https://www.bahn.de/faq/pk/angebot/regionale-angebote/deutschland-ticket
- 連邦政府：全国共通の価格・事業者から連絡がある場合の同意
  https://www.bundesregierung.de/breg-de/bundesregierung/bundeskanzleramt/deutschlandticket-2134074

この表はDB契約の区分を説明するためのもので、他社の期限を推定するものではない。


## 2026-11-11 公式FAQ再確認による訂正・本文更新

### 確認した追加一次情報

- 連邦政府FAQ（2026-11-05公表）：多くの契約は2027-01-01に自動調整され、一部は利用者の同意が必要。必要な場合は販売事業者が対象者へ連絡する。全国共通の回答期限は示していない。
  https://www.bundesregierung.de/breg-de/bundesregierung/bundeskanzleramt/deutschlandticket-2134074
- DB個人契約FAQ：2026-10-14までに注文した既存契約は2026-11-30までに契約者本人が回答。2026-10-15以降の注文は別途同意不要。回答がなければ2026-12-31付で終了し、同日まで再有効化できる。
  https://www.bahn.de/faq/pk/angebot/regionale-angebote/deutschland-ticket/vertragsaenderungen-dt
- DB法人向けJobticket FAQ：既存Jobticketは原則2026-11-30までに回答。2027-01-01から月額最大63.46ユーロ（個別の勤務先補助を差し引く）。勤務先が月額を全額負担し、DBとの枠組み契約を維持する場合は本人の同意不要。2026-10-15以降の注文も別途同意不要。
  https://www.bahn.de/faq/gk/angebot/zeitkarten/deutschland-ticket/kuendigung
- DB Semesterticket FAQ：2026/27年冬学期と2027年夏学期は今回の価格変更の影響を受けず、個別同意不要。2027-06-01以降に始まる学期から新価格適用。
  https://www.bahn.de/faq/pk/angebot/regionale-angebote/deutschland-ticket

### 本文で実施した修正

- 全国共通の価格改定と、各販売事業者の同意手続きを分離。
- 11月30日を全国一律期限と誤読しない説明へ修正。
- DB個人契約の注文日（10月14日まで／10月15日以降）と契約者本人の操作を明記。
- Jobticketの63.46ユーロは勤務先補助を差し引く前の上限であり、従業員の固定負担額ではないことを追加。
- 勤務先が月額を全額負担し、DBとの枠組み契約を維持する場合の同意不要例外を追加。
- Semesterticketの2026/27冬学期・2027夏学期の扱いを維持。
- 関連記事を鉄道・時刻表に絞り、保険・税・住宅給付など無関係なリンクを削除。

### 実装状態

Markdown本文はPRブランチで更新済み。npm run buildによるregistry、生成HTML、hub、search index、sitemapの再生成と npm run validate・ブラウザーテストは未完了。公開mainへの反映・検索流入の改善は確認していない。

## 2026-12-21 期限後の緊急更新

DBの現行FAQを再確認し、11月30日を過ぎた読者が今できる操作を記事の結論・タイトル・チェックリストへ移した。

- DB個人契約で解約が開始された場合、契約状態は `Kündigung eingeleitet`。2026年12月31日まではAboportalまたはDB Navigatorの `Abo reaktivieren` から再有効化できる。
- 再有効化後は月66.80ユーロと追加運賃条件で継続し、状態は `aktiv` になる。
- 2026年12月31日を過ぎた場合、2027年分はDB Navigatorまたはbahn.deで新規契約が必要。
- 2027年1月1日以降に無効な券で乗車した場合、DBは最低60ユーロの増額運賃を案内している。
- Jobticketは月最大63.46ユーロから個別の勤務先補助を差し引くというDB FAQの記載を再確認。勤務先が全額負担し、DBとの枠組み契約を維持する場合は個人同意不要。
- Deutschland-Semesterticketは2026/27冬学期・2027夏学期に今回の価格変更の影響なし。2027年6月1日以降に始まる学期から新価格を適用。

確認した一次資料（2026年12月21日）：

- https://www.bahn.de/faq/kuendigung
- https://www.bahn.de/faq/pk/angebot/regionale-angebote/deutschland-ticket/vertragsaenderungen-dt
- https://www.bahn.de/faq/gk/angebot/zeitkarten/deutschland-ticket/kuendigung
- https://www.bahn.de/faq/deutschlandsemesterticket

画像は既存のAI生成編集画像を維持し、ライセンス表記も変更しない。DB以外の販売事業者の期限は推測しない。
