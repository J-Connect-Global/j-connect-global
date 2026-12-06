# デュッセルドルフのクリスマスマーケット記事：2026年12月6日改稿レビュー

対象：E004 `christmas-markets-duesseldorf`。既存URL `/germany/ja/events/christmas-markets-duesseldorf/` と公開日 `2026-06-12` を維持。本文・見出し・地図・写真・モデルコース・体験・予算を最新のケルン記事に合わせて改稿した。主催者情報の確認日は2026年12月6日。

## 編集上の結果

- 年を含まない短いタイトルに変更し、2026年12月の更新版であることはタグと公開ヘッダーに委ねた。`updated_at` / `last_verified` は12月6日、次回確認は12月23日。終了した11月のタグを削除。
- 6会場の番号を固定：①Roncalli、②Altstadt、③Märchen、④Kö-Bogen、⑤Schadow、⑥Winter Village。古いEngelchenやHandwerkerを追加の独立会場として扱わない。
- 承認済みの3Dイラスト地図を本文へ採用。縮尺・道路・建物は概略であることをキャプションに明示し、正確な経路は座標付きGoogle Mapsリンクで案内する。位置関係はライン川の東岸。MärchenはSchadowplatz。
- 会場6件と体験2件のH3に現地名とGoogle Mapsリンクを付け、各見出し直後に対応する実写真を配置。地図の後に重複する写真紹介H2・導入は置かない。
- 表紙を汎用AI画像からフリンガー通りの実写真へ変更。表紙と本文8点のalt・captionは `2026-12-06-duesseldorf-photo-sources.json` と一致させた。撮影年を確認できない写真は2026年撮影と説明しない。Kö on Iceの写真は氷面ではなくコルネリウス広場のリンク周辺を写したものとして説明。
- 食品は既存ケルン記事の6イラストを再利用し、ドイツ語名・日本語名・説明を4列表へ。AI表記は共通レンダラーが表末尾に1回表示する。フラムラックスのパンは提供例として明記し、実際の提供形式を断定しない。
- 屋台のドイツ語3文は依頼どおり食べ物・飲み物・お土産セクションの最終段落へ配置。直後が観覧車・スケート体験のH2。これは今回の明示的な編集依頼に基づく。
- 6つのモデルコースと会場別滞在時間は編集部の計画例として表示。個人の実体験や現地取材を捏造していない。

## 編集採点

`docs/article-content-quality-standard-2026-12.md` の基準による原稿レビュー。点数は編集上の判断で、ビルド・翻訳・ブラウザ・本番確認の代わりではない。

| 項目 | 配点 | 改稿前 | 改稿後 | 根拠 |
| --- | ---: | ---: | ---: | --- |
| 検索意図 | 20 | 16 | 19 | 日程に加え、会場選び・料金・年末営業を冒頭から判断できる |
| 具体性と網羅性 | 20 | 11 | 19 | 6会場の個性、2体験、6コース、祝日の違いまで補強 |
| 実用性 | 20 | 13 | 19 | 8地図リンク、身長と年齢の料金差、支払い・WC・ベビーカー条件 |
| 正確性と鮮度 | 15 | 10 | 14 | 公式運営者の個別営業時間・現行料金と照合。未確認の実売価格を作らない |
| 図表と具体例 | 10 | 6 | 9 | 地図、実写真9点、料理6点、日程・料金・モデルコースの表 |
| 独自の読者価値 | 10 | 5 | 9 | 日本語の現地名併記、古い会場区分との混同防止、Pfandの計算例 |
| 読みやすさ | 5 | 3 | 4 | ケルンと共通の構成。実際の画面表示は統合後の検証が必要 |
| 合計 | 100 | 64 | 93 | 内容面では公開候補。技術検証・CI・本番反映の確認は別途実施 |

## 一次情報で確認した数値・例外

### 市場6会場

全会場の会期は11月19日〜12月30日、11月22日・12月25日は休業、12月24日は11〜15時。通常時間と12月26日の終了時刻は運営者別に採用する。

| 対象 | 採用した時間 | 原典 |
| --- | --- | --- |
| ②〜⑤ | 日〜木11〜20時、金・土11〜21時。12/26は14〜21時 | [D.LIVE 2026年発表](https://www.d-live.de/artikel/das-ist-der-duesseldorfer-weihnachtsmarkt-2026) |
| ①Roncalli | 日〜木11〜21時、金・土11〜22時。12/26は14〜20時 | [運営者公式](https://weihnachtspromenade.de/) |
| ⑥Winter Village | 毎日11〜22時。12/26は14〜20時 | [運営者の来場案内](https://thewintervillage-dus.de/besucherinfo/) |
| 入場料 | 中心部のマーケット散策は無料 | [Visit Düsseldorf FAQ](https://www.visitduesseldorf.de/erleben/veranstaltungen/weihnachtsmarkt-duesseldorf/faq) |

総合案内の「出店者が22時まで延長可能」を全屋台の確定閉店時刻として扱わない。RoncalliのWeb検索による直接openはエラーとなったが、原典HTMLをHTTPSで直接取得し、通常時間・12/26の時間を照合できた。

### 観覧車とスケート

| 対象 | 確認済み内容 | 原典 |
| --- | --- | --- |
| Wheel of Visionの会期 | 2026/10/23〜2027/1/3 | [運営者情報](https://www.duesseldorf.riesenrad.info/informationen/) |
| Wheelの通常時間 | 12/26まで日〜木11〜21時、金・土11〜22時。12/27以降は各1時間短縮 | 同上 |
| Wheelの年末年始 | 12/24休、12/25・26は13〜19時、12/31は11〜19時、1/1は13〜19時 | 同上 |
| Wheel料金 | 一般9 €、身長1.40m未満6 €、3歳以下無料 | 同上 |
| Wheel利用条件 | 標準乗車10〜12分。暖房付き閉鎖型。ベビーカー持込不可、車椅子幅60cm以下。オンライン券も窓口確認が必要 | [運営者FAQ](https://www.duesseldorf.riesenrad.info/faq/) |
| Kö on Iceの会期 | 2026/11/6〜2027/1/10 | [運営者営業時間](https://deg-winterwelt.de/oeffnungszeiten) |
| Kö on Iceの通常時間 | 12月は日〜木11〜21時、金・土11〜22時。1月は各1時間短縮 | 同上 |
| Kö on Iceの年末年始 | 12/24休、12/25・26は13〜18時、12/31は11〜18時、1/1は13〜18時。12/25はスケートのみ | 同上 |
| スケート料金 | 大人9 €、11歳未満6 €、貸し靴6 €、ヘルメット希望者無料・在庫限り | [運営者料金](https://deg-winterwelt.de/eislaufen) |

観覧車とスケートの子ども料金は、身長と年齢で基準が異なる。両体験とも11月22日は休業。年末営業表は2026〜27年の曜日と祝日例外を優先して転記した。スケート＋貸し靴は大人15 €・11歳未満12 €、大人の観覧車＋スケート＋貸し靴24 €は上記料金の単純合算。

飲食15〜25 €／25〜40 €は編集部が設定した予算枠の例で、店舗の実売価格・セット料金ではない。Pfandの5 €＋4 €も仕組みを説明する仮の計算例。交通費・土産・返却前の保証金を予算表へ混ぜていない。

## 楽しみ方・食事・子ども向けの補足ソース

下記はすべて2026年12月6日確認。出店者名の情報と実際の商品価格は分け、価格未確認の品には金額を付けていない。

| 本文の内容 | 一次資料 |
| --- | --- |
| ①歴史的車両、ガラス張り建物、ビオ・グリューワイン | [Roncalli公式](https://weihnachtspromenade.de/) |
| ①ライベクーヘン | [Visit：出店111](https://www.visitduesseldorf.de/attraktionen/reibekuchen-1cef9d2205) |
| ①直火焼きサーモン | [Visit：出店119](https://www.visitduesseldorf.de/attraktionen/flammlachs-4b55ffe8ed) |
| ②アーモンド、地元土産／Füchschen-Almの暖房なし | [Visit：11月24日記事](https://www.visitduesseldorf.de/storys/2026/11/24/weihnachtsmarkt-duesseldorf-2/) |
| ③回転木馬 | [Visit：Märchenの回転木馬](https://www.visitduesseldorf.de/attraktionen/kinderkarussell-am-maerchen-markt-7baaacfa39) |
| ③ポッフェルチェ・ワッフル | [Visit：出店816](https://www.visitduesseldorf.de/attraktionen/poffertjes-kaiserschmarrn-und-waffeln-am-maerchen-markt-833a5dc229) |
| ③キンダープンシュ | [Visit：出店829](https://www.visitduesseldorf.de/attraktionen/gluehwein-82c1b0231a) |
| ④紙の星 | [Visit：JustStars](https://www.visitduesseldorf.de/attraktionen/juststars-08969f12ee) |
| ④焼きリンゴ | [Visit：Bratapfelhaus](https://www.visitduesseldorf.de/attraktionen/bratapfelhaus-am-koe-bogen-markt-484febfa2a) |
| ④サンタ郵便局 | [Visit：Postamt](https://www.visitduesseldorf.de/attraktionen/postamt-604371877a) |
| ⑤名入れグラス | [Visit：Glass Finishing by Edeltraud Jakob](https://www.visitduesseldorf.de/en/attractions/glass-finishing-by-edeltraud-jakob-1063aadd85) |
| ⑤キャンドル | [Visit：Feuer und Flamme](https://www.visitduesseldorf.de/attraktionen/feuer-und-flamme-am-schadow-markt-8622f8da55) |
| ⑥テーブル・シャレー予約、支払い方法、近隣トイレ | [Winter Villageの来場案内](https://thewintervillage-dus.de/besucherinfo/) |
| ①トイレとバリアフリートイレ | [Roncalli FAQ](https://weihnachtspromenade.de/faqs/) |

Postamtの原典本文で確認できたのは、宛名と切手を用意した手紙を投函できること。検索表示に現れた「12月20日まで」は直接openの抽出本文に現れず、本文では終了日として断定しない。全員への返信も保証せず、実施日・時間を個別案内で確認する形にした。個別プログラムは市場の全営業時間に実施するとは限らない。

## 交通の確認

[デュッセルドルフ市の12月5日付発表](https://www.duesseldorf.de/aktuelles/news/detailansicht/newsdetail/anreisetipps-zu-den-duesseldorfer-weihnachtsmaerkten-2)を直接開き、公共交通の推奨、中央駅からU78・U79等でHeinrich-Heine-Alleeへ到達できること、Haus Meer・Heerdter Krankenhaus・SüdparkのP+R、12月12・19・28日の中心部交通規制を確認。過去の原稿にあった空港P13の詳細価格・旧割引期間は、今回の本文で未検証のまま引き継がない。運賃やP+Rの無料条件を一律に断定しない。

## 原稿段階で実施した確認

- 6会場のH3順序と地図番号、2体験を含む8本のGoogle Mapsリンクを確認。
- 本文の画像15点（地図1、実写真8、食品6）の参照ファイルがすべて存在。表紙は別途1点。
- 実写真9点のalt・captionが写真担当のメタデータと一致。
- 食品画像は既存6資産、3フレーズは食べ物セクション最後で、その次が体験H2。
- 8本の内部リンクの既存ページが存在。
- 原稿担当の変更範囲は本文Markdownと本レビューのみ。共有レジストリ、英語辞書、ビルド、テスト、生成物、GitHub操作は統合担当へ委ねる。

## 統合レビュー

- ケルンの最新PR #664（`67f0f59ed2363750c474e3a96e3c2d39f46f035d`）を取り込み、同じカラーGoogle Mapsアイコン、コンパクトな冒頭、短い地図注記を利用。ケルン本文とその保存済みアンカーを維持した。
- 日本語・英語の全テキストを照合。年末年始表は日本語で「12月24日」、英語で「24 Dec」のように月日を明示し、観覧車の身長条件とスケートの年齢条件を分けた。
- 旧デュッセルドルフの主な保存リンク「会場マップと番号一覧」「2026年の日程-営業時間-アクセス」は、新しい対応見出しの空アンカーで維持。
- 承認済み地図は1440×960、718,950 bytes、SHA-256 `8287f55ffc1ce634136d44fd05f8bfcd943f1e2fce795c49df46f5df31454176`。新規の本文写真・表紙は計9枚で、全28派生ファイルの出典・変換・寸法・ハッシュを写真台帳で検証した。
- 地図検証は承認済みイラスト2件を明示的に選択しつつ、従来の11都市・22座標地図・122地点の検証を維持する。
- 日本語名の直後に括弧で原語を併記する見出しが、略称「Kö」の検出で誤って拒否される問題を修正。日本語の説明がない原語見出しを拒否する検査は維持し、正例・負例67ケースの回帰検証を追加した。
- ローカルのChromium実体がなく、公式ダウンロード先がHTTP 403となるため、画面操作はGitHub ActionsのChromiumで実行する。日英・360/768/1440pxの専用テストで、見出しと地図リンク、写真・権利表記、食品表、同じタブでの拡大とフォーカス復元を検証し、成功時のスクリーンショットも保存する。

## 公開ゲート

1. 英語の完全一致辞書を生成HTMLのテキスト単位で補完し、料金・年齢・身長・写真説明を日英で照合。
2. 共通レンダラーによるコンパクトな冒頭、2026年12月表示、8地図アイコン、写真クレジット、食品表末尾のAI表記、地図拡大を検証。
3. 標準build・validate・ブラウザ検証・最終headのCIを通過させる。
4. 本番manifestのmerge SHA一致と日英URL・新しい画像を確認してから公開完了と報告する。

ビルド・CIの実行結果と本番反映の記録は公開用PRに追記する。編集点数は実行結果や公開確認の代わりにしない。
