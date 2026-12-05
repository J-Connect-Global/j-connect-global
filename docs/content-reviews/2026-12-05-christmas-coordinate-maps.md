# クリスマスマーケット地図：11都市・日英22枚

## 目的と対象

AIだけで地図全体を描く方法では、川・道路・会場の位置を正確に保てないため、地理データ、建築イラスト、番号・文字を独立して合成する。公開画像は各記事につき1枚とし、日本語版と英語版で会場の座標を共通にする。

対象は Düsseldorf、Aachen、Neuss、Frankfurt、Stuttgart、Nuremberg、Dresden、Munich、Berlin、Hamburg、Cologne の11都市。既存のURL・会場番号を維持する。Cologneは①〜⑧の本文と実写真を保持し、HEAVENUEは番号を増やさず図外の補足として案内する。

## 正本と再現方法

- `content/christmas-maps/venues.json`：会場・建築の座標、OSM参照、主催者・観光局の公式案内、名称、番号。
- `content/christmas-maps/geometry/*.osm.json.gz`：使用した地理データのスナップショットと来歴。ODbLの表示を保持。
- `content/christmas-maps/sprites.json`：既存AI生成イラストの切り出し範囲と基準点。
- `content/christmas-maps/verification/`：最終画像のハッシュ・寸法・容量、座標を投影した位置、文字の実測値とラベル枠。
- `content/christmas-maps/README.md`：再生成手順と各レイヤーの役割。

画像生成APIを通常ビルドから呼び出さず、公開時はコミット済みのWebPを参照する。日英の画像対応は専用の台帳で指定し、本文画像・拡大リンク・srcsetを同じ言語に揃える。

## 地理と記事の確認

番号付きピンは会場の代表地点であり、入口や個々の屋台の位置を表すものではない。建築イラストの大きさと高さは模式表現とし、道路・河川の形状やピン座標とは分離する。座標から画像への投影誤差の検証は、現地測量精度を保証するものではない。

- Düsseldorf：主催者の6テーマを採用し、AltstadtとKö-Bogenの複数エリアを同じ番号の補助点で表す。Winter Villageをスケートリンクだけに限定しない。承認見本にあったBurgplatzの観覧車、CorneliusplatzのKö on Ice、Girardetbrückeは、観光局の公式座標とOSM形状に照合し、番号なしの補助表示として保持する。
- Neuss：11月29日に終了したFreithofを終了表示とし、12月に訪問できる会場の日程・営業時間を更新。
- Hamburg：公式2026案内に合わせて会場の日程を更新。
- Nuremberg：公式2026会場図に照合し、子ども市をHauptmarkt東側のHans-Sachs-Platz、Feuerzangenbowleを南西・Fleischbrücke付近と説明。
- Frankfurt：Pink Christmasの位置をHauptwacheの南東、Paulsplatzの北西と具体化。
- Munich：近接した①②の座標は動かさず、ピンの直径を調整。拡大時には原寸画像を表示する。
- Berlin：広域表示では主要道路・水域・緑地を優先し、全街区を細部まで立体化しない。
- Cologne：最新mainの会場別実写真、出典、①〜⑧の見出し・表を取り込んだうえで地図のみを差し替える。

主要な確認先は各都市の台帳・記事に保持。Nurembergの位置関係には[観光局の2026公式会場図](https://tourismus.nuernberg.de/fileadmin/dokumente/CKM/CKM_2026/CKM_Budenplan2026_408x207_Web.pdf)を使用。

## 検証と公開条件

`npm run build`と`npm run validate`を実行する。後者は地図の画像ハッシュ・1440px幅・750,000 bytes上限、座標投影、日英ピンの一致、ラベル重なり・文字切れ、英語画像への置換を検証する。全22画像の目視確認も行う。

共有の英語生成処理を含む変更のため、Selective CIでもブラウザ全件検証を選ぶ。Cologneの記事検証は最新mainの写真・見出しのチェックを維持し、新しい地図のパスと1440×1100の寸法に更新する。最終PR headのCI合格後にマージし、デプロイSHAと本番22記事・22画像を照合する。

全記事共通の画像拡大とSelective CI自体は、それぞれPR #656・#655で公開済み。本変更ではそれらを引き継ぎ、通常の公開ゲートを保持する。
