# 都市別クリスマスマーケットガイドのレビュー

比較基準は2026年12月14日着手時の本番ケルン日英版。GitHub Pagesの成功したデプロイと本番manifestの SHA は `e6cf741562c51a5e17cb13570fbd2a122dd26ca3` で一致。公開ページで日程・地図のタブを操作し、配信CSSとJSのバイトハッシュを起点のリポジトリと照合した。

- [本番ケルン日本語版](https://j-connect-global.com/germany/ja/events/cologne-christmas-markets-2026-guide/)、[英語版](https://j-connect-global.com/germany/en/events/cologne-christmas-markets-2026-guide/)、[本番manifest](https://j-connect-global.com/deployment-manifest.json)
- [GitHub Pagesデプロイ記録](https://api.github.com/repos/J-Connect-Global/j-connect-global/deployments/8534623102/statuses)、[対象を公開したPR #798](https://github.com/J-Connect-Global/j-connect-global/pull/798)、[ケルンの既存マップPR #784](https://github.com/J-Connect-Global/j-connect-global/pull/784)
- [ケルンの別PR #808](https://github.com/J-Connect-Global/j-connect-global/pull/808) は着手後にmainへ反映された。公開時の9会場ギャラリーとその出典を維持した。比較基準のケルンには、当時の本番ページに存在した表示を収録している。[マグ写真のPR #811](https://github.com/J-Connect-Global/j-connect-global/pull/811)も維持した。

## 表示と動作の検証

- 22ページをChromiumで1440、768、320 CSS pxの各幅で表示。基準のケルン日英版を含む72ケースでタイムライン、表、イラストとGoogleマップの各タブ、料理、関連記事、公式情報を比較した。日程表はJavaScript無効でも表示される。比較画像では固定ヘッダーを非表示にし、外部フレームの枠を記録した。
- 11都市のGoogle My Mapsからログイン不要でKMLを取得できる。全61会場で、一覧と同じ連番、番号別のスタイル、同順の座標を照合した。フランクフルト、ミュンヘン、ノイスの埋め込みURLもブラウザで開いた。ノイス④が初期表示の上端に隠れたため、全都市の座標範囲とフレームの寸法から初期位置・縮尺を算出し、地図と外部リンクの両方に適用した。
- 採用した10都市の動画フレームは公開oEmbedと一致した。10本とも公開元で本編の再生を確認し、ケルン英語本番では記事内でも再生を確認した。変更後の記事内で全幅にわたって再生する検証は未実施。
- `npm run build` と `npm run validate` は合格。PRの標準GitHub Actionsと比較資料へのリンクはPR本文に記載する。
- [比較画像の抜粋](2026-12-14-christmas-city-guides-comparison.jpg)

## 都市ごとの確認状況

日英両版のレイアウト・地図照合は全都市で合格。下表に素材の未完箇所を示す。全体の合格判定には素材と標準CIの確認が必要。

| 都市 | 日英の確認対象 | 開催風景の写真 | 短尺動画 |
| --- | --- | --- | --- |
| デュッセルドルフ | [JA](https://j-connect-global.com/germany/ja/events/christmas-markets-duesseldorf/) ／ [EN](https://j-connect-global.com/germany/en/events/christmas-markets-duesseldorf/) ／ 7会場 | 代表写真あり | [Deana and Phil](https://www.youtube.com/watch?v=mCIDJuveQZc) |
| アーヘン | [JA](https://j-connect-global.com/germany/ja/events/aachen-christmas-market-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/aachen-christmas-market-2026-guide/) ／ 3会場 | 会場写真未完 #3 | [A M I G O S E R L E B E N](https://www.youtube.com/watch?v=8OFzDN_kBKs) |
| ノイス | [JA](https://j-connect-global.com/germany/ja/events/neuss-christmas-markets-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/neuss-christmas-markets-2026-guide/) ／ 5会場 | 会場写真未完 #2, #3, #4, #5 | 未完 |
| フランクフルト | [JA](https://j-connect-global.com/germany/ja/events/frankfurt-christmas-market-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/frankfurt-christmas-market-2026-guide/) ／ 6会場 | 会場写真未完 #6 | [Walking Duo](https://www.youtube.com/watch?v=Dy4-cy_f3Ok) |
| シュトゥットガルト | [JA](https://j-connect-global.com/germany/ja/events/stuttgart-christmas-market-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/stuttgart-christmas-market-2026-guide/) ／ 4会場 | 会場写真未完 #4 | [Bernd Zehner](https://www.youtube.com/watch?v=VMmsILR40UE) |
| ニュルンベルク | [JA](https://j-connect-global.com/germany/ja/events/nuremberg-christkindlesmarkt-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/nuremberg-christkindlesmarkt-2026-guide/) ／ 5会場 | 会場写真未完 #4 | [Silent Atlas Walks](https://www.youtube.com/watch?v=QSQ0-5MnIH4) |
| ドレスデン | [JA](https://j-connect-global.com/germany/ja/events/dresden-striezelmarkt-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/dresden-striezelmarkt-2026-guide/) ／ 5会場 | 代表写真あり | [Silent Atlas Walks](https://www.youtube.com/watch?v=6KJWgeGWSE0) |
| ミュンヘン | [JA](https://j-connect-global.com/germany/ja/events/munich-christmas-markets-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/munich-christmas-markets-2026-guide/) ／ 7会場 | 代表写真あり | [Münchenview](https://www.youtube.com/watch?v=8nF1xrCYyvU) |
| ベルリン | [JA](https://j-connect-global.com/germany/ja/events/berlin-christmas-markets-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/berlin-christmas-markets-2026-guide/) ／ 5会場 | 代表写真あり | [visitBerlin](https://www.youtube.com/watch?v=Dr4Sc1fharA) |
| ハンブルク | [JA](https://j-connect-global.com/germany/ja/events/hamburg-christmas-markets-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/hamburg-christmas-markets-2026-guide/) ／ 5会場 | 会場写真未完 #4 | [Octavst Travel](https://www.youtube.com/watch?v=GvJ9LKZAG8I) |
| ケルン | [JA](https://j-connect-global.com/germany/ja/events/cologne-christmas-markets-2026-guide/) ／ [EN](https://j-connect-global.com/germany/en/events/cologne-christmas-markets-2026-guide/) ／ 9会場 | 代表写真あり | [The Lovers Passport](https://www.youtube.com/watch?v=o-nFPWNyncc) |

上のJA・ENリンクは現行本番。変更版はドラフトPRのプレビュー資料で確認する。下表に記した撮影年未確認の画像は、その点を未完とする。

## ヒーローと各会場の写真

採用判断では屋台・装飾・来場者と会場の一致を重視した。会場の代表写真を確定できなかった箇所は写真を省いた。現行の画像出典は記事原稿と写真クレジット台帳で照合した。

### デュッセルドルフ

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 継続。撮影年の確認が残る | フリンガー通りのクリスマスピラミッド。観光局の公式写真（撮影年不明）。 | [Visit Düsseldorf / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-altstadt-duesseldorf) | Düsseldorf Tourismus | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。トリミング・縮小・WebP/JPEG変換。同じCC BY-SA 4.0で掲載 |
| 1 Wheel of Vision | 継続。撮影年の確認が残る | ① ブルク広場の観覧車「Wheel of Vision」と周囲の灯り（撮影年不明）。 | [Visit Düsseldorf / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-duesseldorf-weihnachtspromenade) | Visit Düsseldorf | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 2 Roncalli’s Weihnachtspromenade | 継続。撮影年の確認が残る | ② ロンカリのヴァイナハツプロムナーデ。ガラス張りの屋台と川沿いの灯り（撮影年不明）。 | [Visit Düsseldorf / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-duesseldorf-weihnachtspromenade) | Visit Düsseldorf | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 3 Altstadt-Markt | 継続 | ③ 旧市街マルクト広場（Marktplatz）の屋台と来場者、周囲の建物（2014年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:D%C3%BCsseldorf_christmas_market_at_Marktplatz.jpg) | Supercarwaar | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 4 Märchen-Markt | 継続。撮影年の確認が残る | ④ シャドー広場のメルヘンマーケット。白い屋台と回転木馬（撮影年不明）。 | [Visit Düsseldorf / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-duesseldorfer-maerchen-markt) | Düsseldorf Tourismus | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 5 Kö-Bogen-Markt | 継続。撮影年の確認が残る | ⑤ ケーボーゲンマーケットのグリュートゥルムヒェン（GlühTürmchen）。灯りをまとった二階建ての屋台（撮影年不明）。 | [Visit Düsseldorf / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-duesseldorf-koe-bogen-markt) | Düsseldorf Tourismus | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 6 Schadow-Markt | 継続。撮影年の確認が残る | ⑥ シャドー通りのマーケット。青い屋台が続く通りと回転木馬、周囲の建物（撮影年不明）。 | [Visit Düsseldorf / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-duesseldorfer-schadow-markt) | Düsseldorf Tourismus | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 7 The Winter Village | 採用。撮影年の確認が残る | ⑦ ウィンター・ヴィレッジの入口で、来場者が看板や会場の灯りを撮影しています（撮影年未確認）。 | [Tourismus NRW / Visit Düsseldorf](https://www.nrw-tourismus.de/events/weihnachtsmarkt-winter-village) | Eugen Shkolnikov | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |

### アーヘン

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 採用 | 2026年11月30日、アーヘンのカッチュホーフ。大聖堂を背景に屋台と来場者が広場に集まります。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Aachener_Weihnachtsmarkt_%2B_Dom.jpg) | Corradox | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。トリミング・縮小・WebP変換。 |
| 1 Markt | 継続。撮影年の確認が残る | ① 市庁舎前広場。過去のクリスマスマーケットの夕景（撮影：J-Connect編集部） | J-Connectの既存原稿・記事キャプション | J-Connect編集部 | 編集部撮影。掲載中の加工表示を確認 |
| 2 Katschhof | 継続 | ② カッチュホーフ。大聖堂と市庁舎の間に屋台が集まります（2026年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:AC_SO_Weihnachtsmarkt_Katschhof_I.jpg) | Grunpfnul | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 3 Münsterplatz | **未完** | CC BY 4.0。大聖堂を望むカッチュホーフの写真で、③の写真としては位置が異なる。新しいヒーローに採用。 | [確認した候補](https://commons.wikimedia.org/wiki/File:Aachener_Weihnachtsmarkt_%2B_Dom.jpg) | 未確認 | 未確認 |

### ノイス

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 採用 | ノイスのミュンスター広場のクリスマスマーケット。聖堂を背景に屋台を巡る来場者（2007年12月撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Neuss,_Weihnachtsmarkt_(2007).jpg) | Helmut Wessels | [Public Domain](https://commons.wikimedia.org/wiki/File:Neuss,_Weihnachtsmarkt_(2007).jpg)。トリミング・縮小・WebP変換。 |
| 1 Münsterplatz | 継続 | 実写真・2007年12月撮影。作者：Helmut Wessels（Confessio）、Public Domain。2026年の屋台配置を示す写真ではありません。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Neuss,_Weihnachtsmarkt_%282007%29.jpg) | Helmut Wessels (Confessio) | [Public Domain](https://creativecommons.org/publicdomain/mark/1.0/)。縮小・WebP変換。 |
| 2 Am Konvent | **未完** | 主催者ページに「Advent-am-Konvent.jpg」。作者・撮影年・第三者サイトの転載条件が未確認。旧カウフホーフ入口の写真を外した。 | [確認した候補](https://neuss-city.de/veranstaltung/advent-am-konvent/) | 未確認 | 未確認 |
| 3 Freithof | **未完** | 会場を特定できる当日の写真と再利用条件の両方を確認できず。市の案内も照合した。 | [確認した候補](https://neuss-city.de/veranstaltung/weihnachtssingen-auf-dem-freithof/) | 未確認 | 未確認 |
| 4 Further Nikolausmarkt · Neusser Weyhe | **未完** | 郡と市の催し案内で、③とは別の会場であることを確認。会場の営業中写真と転載条件が未確認。 | [確認した候補](https://www.rhein-kreis-neuss.de/de/freizeit-kultur/weihnachten-im-rhein-kreis-neuss/) | 未確認 | 未確認 |
| 5 Rennbahn-Weihnacht · Wetthalle | **未完** | 実際のイベントは旧競馬場のWetthalle。施設全景の写真は市場の開催風景と異なり、今回外した。主催者・郡の写真の再利用条件は未確認。 | [確認した候補](https://www.rhein-kreis-neuss.de/de/freizeit-kultur/veranstaltungen/2026/rennbahn-weihnacht-2/) | 未確認 | 未確認 |

### フランクフルト

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 継続 | 木組みの街並みとツリー、回転木馬の灯りが広がるレーマーベルク広場（2022年撮影）。 | [#visitfrankfurt](https://www.visitfrankfurt.travel/event/frankfurter-weihnachtsmarkt) | #visitfrankfurt, Holger Ullmann | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。原比率のまま縮小・WebP変換。OGのみ1200×630pxへトリミング・JPEG変換。同じCC BY-SA 4.0で掲載。 |
| 1 Römerberg | 継続 | ① レーマーベルク広場。歴史ある建物の前に屋台と灯りが重なる、市場の中心風景です（2024年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christmas_market%2C_Frankfurt_am_Main_(LRM_20241212_205503-2).jpg) | Matti Blume | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)。横長トリミング・縮小・WebP/JPEG変換（変更した画像を元画像のライセンス条件に従い公開） |
| 2 Paulsplatz | 継続 | ② パウルス広場。教会の輪郭と屋台の灯りを一緒に眺められる広場です（2025年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Frankfurt_am_Main_-_Frankfurter_Weihnachtsmarkt_(2025)_3.jpg) | Dr. Thomas Liptak | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。原比率のまま縮小・WebP変換。同じCC BY-SA 4.0で掲載。 |
| 3 Hauptwache | 継続 | ③ ハウプトヴァッヘ。繁華街の高層ビルと屋台が同じ景色に収まります（2025年撮影）。 | [Wikimedia Commons / Flickr](https://commons.wikimedia.org/wiki/File:Frankfurt_-_Weihnachtsmarkt_an_der_Hauptwache.jpg) | Jorge Franganillo | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。原比率のまま縮小・WebP変換。 |
| 4 Roßmarkt | 継続 | ④ ロスマルクト広場。クリスマスピラミッドと高層ビルの組み合わせが、フランクフルトらしい景色をつくります（2026年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Frankfurter_Weihnachtsmarkt_2026_(Roßmarkt).jpg) | Dr. Thomas Liptak | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。原比率のまま縮小・WebP変換。同じCC BY-SA 4.0で掲載。 |
| 5 Rosa Weihnacht · Friedrich-Stoltze-Platz | 継続 | ⑤ シュトルツェ広場のRosa Weihnacht。鮮やかなピンクのツリーと飾りが小さな広場を彩ります（2024年撮影）。 | [Flickr — Pink Christmas tree](https://www.flickr.com/photos/7c0/54169997060) | conceptphoto.info | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)。原比率のまま縮小・WebP変換。 |
| 6 Mainkai / Fahrtor | **未完** | Fahrtorからマイン川沿い。公式の広場一覧・写真を照合。旧画像は2月に対岸から撮った川辺で、市場は写っていない。 | [確認した候補](https://www.visitfrankfurt.travel/erleben/feste-und-veranstaltungen/frankfurter-weihnachtsmarkt) | 未確認 | 未確認 |

### シュトゥットガルト

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 継続。撮影年の確認が残る | 屋根の上にも小さな冬景色が続く、シュトゥットガルトの屋台。 | [in.Stuttgart公式プレスギャラリー](https://www.stuttgarter-weihnachtsmarkt.de/de/servicenavigation/presse) | in.Stuttgart / Thomas Niedermüller | [公式プレス写真（編集用途限定）](https://www.stuttgarter-weihnachtsmarkt.de/de/servicenavigation/presse)。縮小・WebP変換。元の縦横比を保持。OG画像のみ1200×630へ上下トリミング・JPEG変換。 |
| 1 Marktplatz | 継続。撮影年の確認が残る | ① マルクト広場。広場全体に屋台が並び、屋根の上にも飾りが広がります。 | [in.Stuttgart公式プレスギャラリー](https://www.stuttgarter-weihnachtsmarkt.de/de/servicenavigation/presse) | in.Stuttgart / Thomas Niedermüller | [公式プレス写真（編集用途限定）](https://www.stuttgarter-weihnachtsmarkt.de/de/servicenavigation/presse)。縮小・WebP変換。元の縦横比を保持。 |
| 2 Schillerplatz | 継続。撮影年の確認が残る | ② シラー広場。屋台の灯りの向こうにシュティフト教会が見えます。 | [in.Stuttgart公式プレスギャラリー](https://www.stuttgarter-weihnachtsmarkt.de/de/servicenavigation/presse) | in.Stuttgart / Thomas Niedermüller | [公式プレス写真（編集用途限定）](https://www.stuttgarter-weihnachtsmarkt.de/de/servicenavigation/presse)。縮小・WebP変換。元の縦横比を保持。 |
| 3 Schlossplatz | 継続。撮影年の確認が残る | ③ シュロス広場。ツリーと灯りが広がる、中心街の大きな広場です。 | [in.Stuttgart公式プレスギャラリー](https://www.stuttgarter-weihnachtsmarkt.de/de/servicenavigation/presse) | in.Stuttgart / Thomas Niedermüller | [公式プレス写真（編集用途限定）](https://www.stuttgarter-weihnachtsmarkt.de/de/servicenavigation/presse)。縮小・WebP変換。元の縦横比を保持。 |
| 4 Karlsplatz | **未完** | 市の画像はアーカイブ。Karlsplatzの骨董・工芸市で撮ったことと再利用条件を確認できず。通常の蚤の市の写真を外した。 | [確認した候補](https://www.stuttgart.de/veranstaltungskalender/veranstaltungen/antik-und-kunsthandwerkermarkt-538374) | 未確認 | 未確認 |

### ニュルンベルク

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 継続。撮影年の確認が残る | 赤白の屋根が連なるニュルンベルクのクリストキンドレスマルクト。 | [CTZ Nürnberg / Presseportal](https://www.presseportal.de/pm/113984/6165083) | © Florian Trykowski | [Presseportal: royalty-free editorial use with image credit](https://www.presseportal.de/nutzungsbedingungen)。本文WebPは縦横比を保持して縮小。OGのみ1200×630へトリミング・JPEG変換、作者クレジット追加。 |
| 1 Hauptmarkt | 継続 | 中央広場の市で、丸いレープクーヘンや飾り菓子が並ぶ屋台。2023年撮影。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christkindlesmarkt_2023_N%C3%BCrnberg_007.jpg) | DALIBRI | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縦横比を保持して縮小・WebP変換。トリミングなし。同じCC BY-SA 4.0で掲載。 |
| 2 Hans-Sachs-Platz | 継続 | 白い馬と華やかな装飾が目を引く、子どもの市の回転木馬。2022年撮影。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:N%C3%BCrnberger_Kinderweihnacht_2022_015.jpg) | DALIBRI | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縦横比を保持して縮小・WebP変換。トリミングなし。同じCC BY-SA 4.0で掲載。 |
| 3 Rathausplatz | 継続 | 都市名を掲げた赤白の屋台が並ぶ姉妹都市のマーケット。2023年撮影。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:N%C3%BCrnberg_2023_-_Markt_der_Partnerst%C3%A4dte_003.jpg) | DALIBRI | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縦横比を保持して縮小・WebP変換。トリミングなし。同じCC BY-SA 4.0で掲載。 |
| 4 Original Regional · St. Sebald | **未完** | 市メディア庫にOriginal Regionalの候補。画像単位の利用条件を取得できず。ゼーバルト教会の建物写真を外した。 | [確認した候補](https://mediathek.nuernberg.de/bilder/nuernberger-christkindlesmarkt-originalregional-625/) | 未確認 | 未確認 |
| 5 Feuerzangenbowle · Fleischbrücke | 継続。撮影年の確認が残る | 川沿いの大鍋と灯りが目印の、飲み物を主役にした冬イベント。 | [Nürnberger Feuerzangenbowle / Die Kessel GbR press gallery](https://www.nuernberger-feuerzangenbowle.de/presse.html) | © CTZ Nürnberg / Kristof Göttling | [Organizer press permission: Abdruck honorarfrei – Belegexemplar erbeten](https://www.nuernberger-feuerzangenbowle.de/presse.html)。縦横比を保持して縮小・WebP変換。トリミングなし。原画像の右下クレジットを保持。 |

### ドレスデン

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 採用 | ドレスデンのアルトマルクトに並ぶシュトリーツェルマルクトの屋台と来場者（2024年11月30日撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:20241130.Altmarkt.590_Striezelmarkt.-022.jpg) | Bybbisch94 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。トリミング・縮小・WebP変換。 |
| 1 Striezelmarkt · Altmarkt | 継続 | ① シュトリーツェルマルクトのグリューワイン屋台。雪をまとった飾りも散策の楽しみです（2023年撮影）。 | [Wikimedia Commons / Dresden, Striezelmarkt -- 2023 -- 9362](https://commons.wikimedia.org/wiki/File:Dresden,_Striezelmarkt_--_2023_--_9362.jpg) | Dietmar Rabich | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)。縮小・WebP変換（旧版は横長トリミング）。同じCC BY-SA 4.0で掲載 |
| 2 Advent auf dem Neumarkt | 継続 | ② ノイマルクトの市。教会と広場の建物を背景に、歴史を感じる屋台が並びます（2025年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christmas_market_Neumarkt_Dresden_2025-12-04_13.jpg) | Leonhard Lenz | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。縮小・WebP変換 |
| 3 Adventsspektakel · Stallhof | 継続 | ③ 中世のクリスマス市。城の中庭と回廊が、旧市街の広場とは違う雰囲気をつくります（2025年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christmas_market_Stallhof_Dresden_2025-12-04_01.jpg) | Leonhard Lenz | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。縮小・WebP変換 |
| 4 Augustusmarkt · Hauptstraße | 継続 | ④ アウグストゥスの市。旧市街からエルベ川を渡ると、白い屋台が並ぶ北岸の市場へ（2026年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:20261204.Augustusmarkt_auf_der_Hauptstra%C3%9Fe_(Dresden).-014.jpg) | Bybbisch94 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 5 Dresdner Winterlichter · Prager Straße | 継続 | ⑤ 冬のイルミネーション。中央駅から旧市街へ向かうプラーガー通りが、屋台と灯りで彩られます（2025年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:20251201.Dresdner_Winterlichter_(Weihnachtsmarkt).-011.jpg) | Bybbisch94 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |

### ミュンヘン

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 継続 | 新市庁舎の前に広がるマリエン広場の夜景（2024年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:MR_B3A7817.jpg) | Tanja Wolff | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)。縮小・WebP変換。元の縦横比を保持。OG画像のみ1200×630pxへトリミング。CC BY-SAの派生画像は同じライセンスで掲載。 |
| 1 Marienplatz | 継続 | ① マリエン広場。飾りを眺めながら屋台を巡る楽しみは、ツリーの夜景とともにこの市の魅力です（2013年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:M%C3%BCnchen_Marienplatz_Weihnachtsmarkt_2013.jpg) | Usien | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)。横長トリミング・縮小・WebP/JPEG変換（変更した画像を元画像のライセンス条件に従い公開） |
| 2 Petersplatz | 継続 | ② クリッペ市。聖ペーター教会のそばに、降誕の飾りを扱う屋台が並びます（2025年撮影）。 | [Wikimedia Commons — Kripperlmarkt 2025 vor dem Alten Peter](https://commons.wikimedia.org/wiki/File:Kripperlmarkt_2025_vor_dem_Alten_Peter.jpg) | Richard Huber | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。縮小・WebP変換。元の縦横比を保持。CC BY-SAの派生画像は同じライセンスで掲載。 |
| 3 Residenz / Kaiserhof | 継続 | ③ レジデンツの村。宮殿の中庭で、焼きアーモンドやレープクーヘンの屋台に温かい灯りがともります（2022年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Residenz_M%C3%BCnchen_Weihnachtsdorf_09.jpg) | Burkhard Mücke | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)。縮小・WebP変換。元の縦横比を保持。CC BY-SAの派生画像は同じライセンスで掲載。 |
| 4 Wittelsbacherplatz | 継続 | ④ 中世風マーケット。歴史を意識した屋台の意匠が、ほかの市と違う雰囲気をつくります（2018年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mittelalterliches_Adventsspektakel_M%C3%BCnchen_2018_-_1.jpg) | Ricardalovesmonuments | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)。縮小・WebP変換。元の縦横比を保持。CC BY-SAの派生画像は同じライセンスで掲載。 |
| 5 Theresienwiese | 継続 | ⑤ トールウッド冬祭り。広い会場で、屋台と文化プログラムを組み合わせて過ごせます（2023年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tollwood_M%C3%BCnchen.jpg) | Edelmauswaldgeist | [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.en)。縮小・WebP変換。元の縦横比を保持。 |
| 6 Stephansplatz | 継続。撮影年の確認が残る | ⑥ ピンク・クリスマス。色鮮やかな灯りと舞台が、広場の夜を明るく彩ります。 | [Pink Christmas · official press photos](https://www.pink-christmas.de/#presse) | Foto: Pink Christmas | [Official press photo; credit required](https://www.pink-christmas.de/#presse)。縮小・WebP変換。元の縦横比を保持。 |
| 7 Münchner Freiheit | 継続 | ⑦ シュヴァービングの市。工芸の屋台を一つずつ巡りたくなる、温かい夜の景色です（2018年撮影）。 | [Schwabinger Weihnachtsmarkt · official press photos](https://www.schwabingerweihnachtsmarkt.de/presse/fotos/) | © Schwabinger Weihnachtsmarkt · Foto: Thomas Gießner | [Official press photo; royalty-free with source credit](https://www.schwabingerweihnachtsmarkt.de/presse/fotos/)。縮小・WebP変換。元の縦横比を保持。 |

### ベルリン

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 継続 | 赤の市庁舎前の市場。ネプチューンの噴水へ続く屋台通り（2025年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christmas_market_Rotes_Rathaus_Berlin-Mitte_at_night_2025-12-12_04.jpg) | Leonhard Lenz | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。本文は縦横比を保持してWebP変換。OGは横長トリミング・JPEG変換 |
| 1 Gendarmenmarkt | 継続 | ① ジャンダルメンマルクト。コンツェルトハウスとシラー像の前に広がる市場（2016年撮影）。 | [2016-11-22 Christmas market on Gendarmenmarkt, Berlin.jpg](https://commons.wikimedia.org/wiki/File:2016-11-22_Christmas_market_on_Gendarmenmarkt,_Berlin.jpg) | Sergey Galyonkin | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)。縮小・WebP変換。同じCC BY-SA 2.0で掲載 |
| 2 Schloss Charlottenburg | 継続 | ② シャルロッテンブルク宮殿前。宮殿の照明と木の屋台が広がる景色（2024年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christmas_market_Schloss_Charlottenburg_Berlin-Charlottenburg_2024-12-23_07.jpg) | Leonhard Lenz | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。縦横比を保持して縮小・WebP変換 |
| 3 Rotes Rathaus / Neptunbrunnen | 継続 | ③ 赤の市庁舎前。歴史ある市庁舎と、食事や散策を楽しむ人々（2024年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christmas_market_Rotes_Rathaus_Berlin-Mitte_2024-12-22_08.jpg) | Leonhard Lenz | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。縦横比を保持して縮小・WebP変換 |
| 4 Breitscheidplatz | 継続 | ④ 記念教会前。教会のそばに木のおもちゃや飾りの屋台が並びます（2026年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Berlin_Breitscheidplatz_christmas_market_20261130_09.jpg) | NutzerAusBerlin | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。縦横比を保持して縮小・WebP変換 |
| 5 Kulturbrauerei | 継続 | ⑤ ルチア・クリスマス市。旧醸造所の中庭に包まれた北欧風の市場（2022年撮影）。 | [Lucia Weihnachtsmarkt](https://www.lucia-weihnachtsmarkt.de/presse/) | Lucia Weihnachtsmarkt in der Kulturbrauerei, Berlin-Prenzlauer Berg / Foto: Jim Kroft | [公式プレス写真（編集・報道用途）](https://www.lucia-weihnachtsmarkt.de/presse/)。縦横比を保持して縮小・WebP変換 |

### ハンブルク

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 継続 | 市庁舎と市場の入口を彩る冬の灯り（2024年撮影）。 | [Pexels](https://www.pexels.com/photo/magical-evening-at-hamburg-christmas-market-29570545/) | Frank Rietsch | [Pexels License](https://www.pexels.com/license/)。縮小・WebP変換。OG画像のみ横長トリミング・JPEG変換。 |
| 1 Rathausmarkt | 継続 | ① 市庁舎前マーケットのにぎわいと光のツリー（2010年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Hamburg_Rathausmarkt%2C_Weihnachtsmarkt.jpg) | TH:Korr | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0)。横長トリミング・縮小・WebP/JPEG変換（変更した画像を元画像のライセンス条件に従い公開） |
| 2 Jungfernstieg | 継続 | ② 白い屋台と頭上の灯りが続くユングフェルンシュティーク（2024年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Hamburg_Jungfernstieg_jarmark_1.jpg) | Andrzej Otrębski | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換（元画像と同じライセンスで掲載） |
| 3 Spielbudenplatz | 継続 | ③ 夕暮れのサンタ・パウリ。木の屋台と音楽の広場に人々が集まります（2024年撮影）。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Santa_Pauli_2024-12-23_45.jpg) | C.Suthorn | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換（元画像と同じライセンスで掲載） |
| 4 St. Petri | **未完** | 市・運営者に会場風景の候補。第三者掲載の条件が未確認。聖ペトリ教会の会期外写真を外した。 | [確認した候補](https://www.hamburg.de/tourismus/weihnachten-hamburg/weihnachtsmarkt-hamburg/weihnachtsmarkt-petrikirche-301062) | 未確認 | 未確認 |
| 5 Fleetinsel | 継続 | ⑤ フレートインゼルの白い屋根と星の飾り。小さな会場に温かな灯りが広がります（2010年撮影）。 | [Wikimedia Commons — Hamburg, Christmas market on the Fleethof, image 1](https://commons.wikimedia.org/wiki/File:Hamburg,_Christmas_market_on_the_Fleethof,_image_1.jpg) | Dguendel | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。縮小・WebP変換（元画像と同じライセンスで掲載） |

### ケルン

| 掲載箇所 | 判定 | 撮影地・撮影年・内容 | 出典 | 作者 | 利用条件・加工 |
| --- | --- | --- | --- | --- | --- |
| ヒーロー | 継続。撮影年の確認が残る | ケルン大聖堂前のクリスマスマーケット。 | [KölnTourismus / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-koelner-dom) | KölnTourismus GmbH, Dieter Jacobi | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。トリミング・縮小・WebP/JPEG変換。同じCC BY-SA 4.0で掲載 |
| 1 Weihnachtsmarkt am Kölner Dom | 継続 | ① ケルン大聖堂前（ロンカリ広場）。星の飾りとツリーの向こうに、大聖堂の繊細な外観が迫ります（2023年撮影）。 | [KölnTourismus](https://www.koelntourismus.de/erlebnisse-lifestyle/veranstaltungen/detail/weihnachtsmarkt-am-koelner-dom) | KölnTourismus, Foto: Christoph Seelbach | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 2 Heinzels · Alter Markt | 継続 | ② アルター・マルクトの「ハインツェルの冬物語」。小人の飾りや木造の屋台が、昔話のような雰囲気をつくります（2023年撮影）。 | [KölnTourismus](https://www.koelntourismus.de/erlebnisse-lifestyle/veranstaltungen/detail/heinzels-wintermaerchen) | KölnTourismus, Foto: Christoph Seelbach | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 3 Heinzels · Heumarkt | 継続 | ③ ホイマルクトの屋外スケートリンク。木造の屋台と旧市街の建物に囲まれて滑る景色が、この会場の魅力です（2023年撮影）。 | [KölnTourismus](https://www.koelntourismus.de/erlebnisse-lifestyle/veranstaltungen/detail/heinzels-wintermaerchen) | KölnTourismus, Foto: Christoph Seelbach | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 4 Hafen-Weihnachtsmarkt | 継続。撮影年の確認が残る | ④ チョコレート博物館前の港マーケット。マラコフ塔や水面に映る灯りを楽しめます。 | [KölnTourismus](https://www.koelntourismus.de/erlebnisse-lifestyle/veranstaltungen/detail/koelner-hafen-weihnachtsmarkt) | KölnTourismus, Foto: Christoph Seelbach | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 5 Markt der Engel | 継続 | ⑤ 天使の市場（ノイマルクト）を彩る星のイルミネーション（2013年撮影）。白い屋台の上に、幾重もの星が輝きます。 | [Wikimedia Commons / Weihnachtszeit, Winterzeit (40)](https://commons.wikimedia.org/wiki/File:Weihnachtszeit,_Winterzeit_(40).jpg) | Pavel Eremeev (Eremeev), © upashi.livejournal.com | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。縮小・WebP変換。同じCC BY-SA 3.0で掲載 |
| 6 Nikolausdorf | 継続 | ⑥ ニコラウス村（ルドルフ広場）。木組み風の屋台と、色鮮やかな入口の飾りが迎えてくれます（2023年撮影）。 | [KölnTourismus](https://www.koelntourismus.de/erlebnisse-lifestyle/veranstaltungen/detail/nikolausdorf) | KölnTourismus, Foto: Christoph Seelbach | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 7 Weihnachtsmarkt im Stadtgarten | 継続。撮影年の確認が残る | ⑦ シュタットガルテンのマーケットで撮影された星形ランタン。色や模様の違いも、贈り物探しの楽しみです。 | [KölnTourismus / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-stadtgarten-koeln) | KölnTourismus GmbH, Dieter Jacobi | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |
| 8 Santas Weihnachtsmarkt · MediaPark | 継続。撮影年の確認が残る | ⑧ メディアパークのサンタ市場。池のそばに、色鮮やかな屋台と照明が広がります。 | [MVP Weihnachtsmarkt GmbH / Presseportal](https://www.presseportal.de/pm/183483/40000293) | © MVP Weihnachtsmarkt GmbH, Foto: Jannik Czauderna, Visual Excellence | [主催者プレス写真（編集記事への無償利用）](https://www.presseportal.de/api/image_info.htx?id=75bf7e7f-848d-4beb-a70c-241f6c8092c9&story_id=40000293&render=html)。縮小・WebP変換 |
| 9 HEAVENUE · Friesenplatz | 継続。撮影年の確認が残る | HEAVENUEのパステル色の屋台とカラフルな照明。 | [KölnTourismus / Tourismus NRW](https://www.nrw-tourismus.de/events/weihnachtsmarkt-heavenue-cologne) | KölnTourismus, Foto: Christoph Seelbach | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。縮小・WebP変換。同じCC BY-SA 4.0で掲載 |

## 動画の利用条件

採用動画はYouTubeの公式oEmbed応答で、当該動画のiframeを確認した。元動画はYouTubeのプレーヤーで表示する。使用区間がある動画は公式の開始・終了指定を利用する。
ノイスの候補は [Glomexの2026年の市場紹介](https://video.glomex.com/social-fun/v-d4ra6av1omzd-weihnachtsmarkte-in-neuss-alle-infos-zu-den-markten-2026)。J-Connectでのプレーヤー使用条件・配信範囲の確認が残る。

| 都市 | 配信元 | 元動画 | 使う区間 |
| --- | --- | --- | --- |
| ケルン | The Lovers Passport | [This is your sign to visit Cologne for Christmas 🎄 This city does not do one Christmas market, it](https://www.youtube.com/watch?v=o-nFPWNyncc) | 動画全編 |
| デュッセルドルフ | Deana and Phil | [German Christmas Market Tour in Düsseldorf, Germany 🇩🇪](https://www.youtube.com/watch?v=mCIDJuveQZc) | 20–70秒 |
| アーヘン | A M I G O S E R L E B E N | [50€ Weihnachtsmarkt-Challenge in Aachen! 🎄](https://www.youtube.com/watch?v=8OFzDN_kBKs) | 20–65秒 |
| フランクフルト | Walking Duo | [Magical Christmas Market in Frankfurt 🎄✨](https://www.youtube.com/watch?v=Dy4-cy_f3Ok) | 動画全編 |
| ニュルンベルク | Silent Atlas Walks | [NUREMBERG, GERMANY 🇩🇪 Christmas Market 2026 at Night &#124; Christkindlesmarkt & Street Food &#124; 4K](https://www.youtube.com/watch?v=QSQ0-5MnIH4) | 0–55秒 |
| ドレスデン | Silent Atlas Walks | [DRESDEN, GERMANY 🇩🇪 Christmas Market 2026 Opening Night &#124; Striezelmarkt & 3 More Markets &#124; 4K Walk](https://www.youtube.com/watch?v=6KJWgeGWSE0) | 0–55秒 |
| ミュンヘン | Münchenview | [Münchner Christkindlmarkt 2025 am Eröffnungstag &#124; Weihnachtsmarkt München Marienplatz](https://www.youtube.com/watch?v=8nF1xrCYyvU) | 0–50秒 |
| ベルリン | visitBerlin | [We went to WeihnachtsZauber Gendarmenmarkt to enjoy all the delicacies! #shorts #christmas #food](https://www.youtube.com/watch?v=Dr4Sc1fharA) | 動画全編 |
| ハンブルク | Octavst Travel | [HAMBURG CHRISTMAS MARKET 2026 🇩🇪 &#124; Town Hall Christmas Magic 🎄](https://www.youtube.com/watch?v=GvJ9LKZAG8I) | 動画全編 |
| シュトゥットガルト | Bernd Zehner | [Der BESTE WEIHNACHTSMARKT bisher? 😳🎄 (STUTTGART)](https://www.youtube.com/watch?v=VMmsILR40UE) | 0–50秒 |
