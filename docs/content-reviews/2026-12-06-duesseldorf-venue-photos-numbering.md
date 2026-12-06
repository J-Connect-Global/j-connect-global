# デュッセルドルフ：会場写真と番号の修正（2026年12月6日）

対象はE004 `christmas-markets-duesseldorf`。ユーザーから、旧市街・シャドー通り・Winter Villageの写真が近接構図で会場の情報量に乏しいこと、ブルク広場・観覧車を①として他の番号を順に変更することの指摘があった。既存の記事URLと公開日を維持して修正する。

## 番号と記事構成

同日の初回公開レビュー `2026-12-06-duesseldorf-christmas-guide.md` はPR #665時点の記録。本修正では、無番号だった観覧車を①へ、旧①〜⑥をそれぞれ②〜⑦へ変更する。

| 番号 | 場所 | 区分 |
| --- | --- | --- |
| ① | ブルク広場・観覧車（Burgplatz / Wheel of Vision） | 観覧車 |
| ② | ロンカリ川沿い（Roncalli’s Weihnachtspromenade） | クリスマスマーケット |
| ③ | 旧市街（Altstadt-Markt） | クリスマスマーケット |
| ④ | メルヘン（Märchen-Markt） | クリスマスマーケット |
| ⑤ | ケーボーゲン（Kö-Bogen-Markt） | クリスマスマーケット |
| ⑥ | シャドー通り（Schadow-Markt） | クリスマスマーケット |
| ⑦ | ウィンター・ヴィレッジ（The Winter Village） | クリスマスマーケット |

公式の市場は6会場のままで、番号は観覧車を含めた7スポット。観覧車の期間・料金・休業日は市場の情報と区別する。スケートは無番号の体験として残す。日英の本文、地図一覧、目的別おすすめ、モデルコース、食品の会場参照、代替テキスト、写真説明を同じ番号に合わせる。観覧車の写真と詳しい案内を①へ移し、後半で写真を重複させない。

番号変更前の7件の見出しアンカーは、同じ場所の新しい見出し内に空アンカーを置いて維持する。座標クエリで場所を対応させ、別の番号へ誤誘導しない。

## イラスト地図

- 旧画像を参照画像に渡し、組み込みの画像編集機能で7つの赤い番号ピンを修正した。観覧車に①を追加し、既存①〜⑥を②〜⑦へ変更。
- 新画像：`assets/images/events/duesseldorf-christmas-market-3d-winter-numbered-20261206.webp`
- 寸法：1440×960。586,686 bytes。WebP quality 90。生成結果の縮小・配信用変換のみを実施。
- SHA-256：`6d881977a7136cca027f300619b28d1498fab0060955964809f55d77b84a59c1`
- 構図、会場名、暖色の灯り、雪景色、ブランド表示、方位、AIイラストで位置関係が概略である旨の注記を目視確認。①〜⑦が各1回、スケートは無番号。
- 正確な徒歩経路は座標付きGoogle Mapsリンクで案内する。イラストを正確な道路地図と説明しない。
- 正確な座標から作る別の地理地図も①観覧車＋②〜⑦の市場へ変更し、既存地点の緯度経度は保持する。

### 画像編集プロンプト

```text
Edit the supplied existing Düsseldorf Christmas market illustrated map. This is a VERY TARGETED NUMBERING REVISION. Preserve the existing complete scene, its beautiful miniature snowy night city artwork, viewpoint, layout, 3:2 landscape aspect, warm lights, all illustrated architecture and river, all label positions and exact text, branding, title, compass, and bottom-right AI disclaimer. Do not redesign, remove, add, move, crop, or invent venues or change any buildings. Modify only the red numbered pin badges as follows. Add one red pin numbered 1 beside the EXISTING cream label ブルク広場・観覧車 / Burgplatz · Wheel of Vision near the existing Ferris wheel on the left upper river edge; it must point to the Ferris wheel/Burgplatz and not overlap the label text. For the six existing red pins, replace only their digits: the old 1 at ロンカリ川沿い / Roncalli’s Weihnachtspromenade becomes 2; old 2 at 旧市街マーケット / Altstadt-Markt becomes 3; old 3 at メルヘンマーケット / Märchen-Markt Schadowplatz becomes 4; old 4 at ケーボーゲン / Kö-Bogen-Markt becomes 5; old 5 at シャドー通りマーケット / Schadow-Markt becomes 6; old 6 at ウィンター・ヴィレッジ / The Winter Village becomes 7. The result must have EXACTLY seven matching red numbered pins: 1 Ferris wheel/Burgplatz, 2 Roncalli promenade, 3 Altstadt, 4 Märchen, 5 Kö-Bogen, 6 Schadow, 7 Winter Village. Keep the skating rink Kö on Ice, Rathaus, Rhein, Königsallee unnumbered. Preserve the original lettering particularly German umlauts and Japanese text faithfully. The existing map is an artistic overview, keep its existing disclaimer. Do not create a legend or extra inset. Same decorative style and same frame as the reference; high detail, legible labels.
```

## 写真と検証記録

| スポット | 差し替え前の問題 | 採用した写真と説明 |
| --- | --- | --- |
| ③ 旧市街 | 1軒の屋台正面が中心で、広場の空間が分かりにくい | Marktplatzの両側の屋台、歩行空間、来場者、周囲の建物が写る構図。2014年撮影と日英の写真説明に明示する |
| ⑥ シャドー通り | 吊り下げ飾りの接写で、会場がほぼ写っていない | 青い屋台列、通路、回転木馬と通り沿いの建物が見える公式ギャラリーの別カット。撮影年不明と表示する |
| ⑦ ウィンター・ヴィレッジ | 来場者の後ろ姿が画面の大半を占める | 運河・並木・光のドームが見えるKönigsalleeの広景。市場の屋台全景とは説明せず、会場周辺写真・撮影年不明と表示する |

写真は元の画角を保って配信用の縮小・WebP変換を行い、接写の切り抜きで引き延ばさない。画像ごとの作者・再利用条件を確認し、出典とライセンスを記事中に表示する。Winter Villageの別候補だった屋台通路の写真は、画像個別の再利用条件が確認できなかったため使用していない。

個別出典・作者・再利用条件・変換・寸法・ハッシュは `2026-12-06-duesseldorf-photo-sources.json` に記録する。旧3枚のファイルは過去のリンクのため保持し、現在の記事で使わない写真のクレジットは現行台帳から整理する。完了したビルド・CI・ブラウザ・本番確認の証跡は公開用PRへ追記する。

## 公開前の確認結果

- `npm run build` と `npm run validate` が成功。英語360/360ルート、727生成HTMLのSEO・画像属性等の検証を通過。
- 地図契約は22座標版・2記事イラスト・124ピン配置で合格。他10都市の座標地図20枚と地理データは変更していない。
- 独立した原稿レビューで、7番号・市場6会場の区分・8つの地図リンク・9写真の順序・年末営業表・①へ戻るリンク・英語の全説明を照合。英語本文・代替テキスト・aria-label・titleの日本語残留は0、重複IDは0。
- 写真の独立レビューで、新9画像ファイルが元画像の全画角を比例縮小した結果と一致。個別ライセンス、撮影年、可視クレジット、srcsetを照合した。写真クレジット検証は292記事・174掲載箇所・158外部写真・317編集写真で合格。
- 公開後検証スクリプトをネットワーク要求なしで実行し、Düsseldorf JA/ENとCologne JA/ENの4ページ、選択画像43/43の寸法・bytes・SHA-256を確認。
- 実ブラウザの最終確認はCIで実行する。日英×スマートフォン・タブレット・PCの専用12ケースで、7つの番号付き見出し・地図・写真・旧アンカー・拡大表示を検証し、画面を確認してからマージする。
