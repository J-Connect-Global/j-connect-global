# E018 Essen Light Festival: 地図・写真候補の引き継ぎ

## 地図（この変更の対象・公開はCIとマージ後に確認）
- JA master: `essen-light-festival-city-orientation-2026-ja.svg` → `assets/images/events/essen-light-festival-city-orientation-2026.svg`
- Localization catalogue: `illustration-labels-20270101018.json` → `content/english-ui/illustration-labels-20270101018.json` （同名がないことを確認）
- EN reference: `essen-light-festival-city-orientation-2026-en.svg`. リポジトリの `scripts/english-illustrations.mjs` による生成先は `assets/images/en/events/essen-light-festival-city-orientation-2026.svg`。
- 760×1080 SVG、390px幅でJA/ENの表示をレンダリング目視確認済み。北向き、2026年の会場のうち6エリアと駅の相対位置。2027年の展示地図・歩行順路・縮尺ではない。
- 製作根拠： https://essen.de/meldungen/pressemeldung_1605407.de.html （2026年の会場）、https://visitessen.de/festivals-highlights/essen-light-festival/ （2027年10月1〜10日開催予定、2027年の会場等未発表）、https://visitessen.de/wp-content/uploads/2026/11/Innenstadtplan-cityplan-touristik-2026.pdf （中心街位置関係）。
- 緯度経度の出典はSVG metadataに記載。独自SVGであり、地図の画像転載なし。

## 記事への挿入
`content/events/essen-light-festival-2026-guide.md` の「2027年の訪問を計画するなら」第1段落の直後に挿入：

```markdown
![エッセン中心街の2026年の会場例と中央駅の位置関係](/assets/images/events/essen-light-festival-city-orientation-2026.svg "2026年に使われた会場の一部と中央駅の位置関係を示す略図。2027年の会場・順路・点灯時間は未発表です。")
```

`content/english/events/essen-light-festival-2026-guide.json` の翻訳辞書に追加：
- エッセン中心街の2026年の会場例と中央駅の位置関係 → Orientation map of selected 2026 Essen city-centre venues and the central station
- 2026年に使われた会場の一部と中央駅の位置関係を示す略図。2027年の会場・順路・点灯時間は未発表です。 → A schematic of selected 2026 venues and the railway station. The 2027 sites, route and lighting hours have not been announced.

## 写真候補（原本データは未取得・未掲載）
以下は会場建築・広場の過去の実写真候補です。光の祭典を撮影した写真ではありません。会場の位置を示す補助として使用し、写真の撮影年・2027年の展示を示すものではないことを明記する。ファイルページと写真ライセンスを調査した段階であり、原画の画角・第三者著作物・人物の識別性等は取得後目視確認する必要あり。CC BY-SAは改変画像も同ライセンス、クレジット（作者、原ページ、ライセンスリンク、縮小/形式変換等の改変内容）を維持する。

| 写真の内容（撮影年） | 撮影者 / 撮影日 | 原ファイルページ | ライセンス |
|---|---|---|---|
| エッセン中央駅・北側入口（2012年） | Wiki05 / 2012-11-16 | https://commons.wikimedia.org/wiki/File:Essen_Hauptbahnhof,_Nordseite.jpg | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Willy-Brandt-Platz付近の旧中央郵便局（2019年） | Fred Romero / 2019-09-30 | https://commons.wikimedia.org/wiki/File:Essen_-_Hauptpost_Essen_(49394430966).jpg | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| Grillo劇場の外観（2012年、合成/HDR写真） | Tuxyso / 2012-07-02 | https://commons.wikimedia.org/wiki/File:Grillo-Theater-2012.jpg | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Kennedyplatz（2015年） | Wiki05 / 2015-04-25 | https://commons.wikimedia.org/wiki/File:Kennedyplatz,_Essen_02.jpg | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Kopstadtplatz（2015年） | Wiki05 / 2015-04-25 | https://commons.wikimedia.org/wiki/File:Kopstadtplatz,_Essen_02.jpg | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 旧聖ゲルトルート教会（現TRUDI、転用前の2019年） | Fred Romero / 2019-10-03 | https://commons.wikimedia.org/wiki/File:Essen_-_St._Gertrud_(49455168322).jpg | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| 夜のエッセン大聖堂（2013年） | SerapioN / 2013-01-01（出典記載） | https://commons.wikimedia.org/wiki/File:Dom_Essen.jpg | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Burgplatzと大聖堂・市役所（2016年） | Tuxyso / 2016-12-04 | https://commons.wikimedia.org/wiki/File:Dom-Essen-mit-Burgplatz-und-Rathaus-2016.jpg | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

別候補：Burgplatz panorama — Островский Александр, Киев / 2011-03-27 / CC BY-SA 3.0 / https://commons.wikimedia.org/wiki/File:NRW,_Essen_-_Burgplatz_(panorama).jpg

## 著作権と取得可否
ドイツ著作権法 UrhG §59 の対象は公共空間に恒常的に設置された作品であり、建築の外観に限る（https://www.gesetze-im-internet.de/urhg/__59.html）。一時設置の光の作品については写真のCCライセンスとは別に、作品自体の利用権利を確認する。既存の月型作品/シャンデリア作品/投影写真はこの注意対象。
主催者の実際の開催画像は、許可確認なしに転載せず公式開催記録へのリンクで案内する： https://essen.de/meldungen/pressemeldung_1606645.de.html 。
GitHub d59128f9 の既存該当画像3点（元画像未移動）:
- `assets/images/events/october2026-light-0.webp`
- `assets/images/events/october2026-light-4.webp`
- `assets/img/events/essen-light-festival-2026-guide.webp`
これらは実際の開催作品を写しているが作品の権利未確定。既存のAI coverを写真に数えない。「写真の出典」の主画像という記載と現在のAI生成カバーが不一致。必要に応じて実写真の出典に修正する。
新Commons原本の取得は許可済みネットワークおよび現行ツールでは確認できず。新規写真8点の公開要件は未達。Google DriveのEssen/Light Festival画像検索でも関連原本なし。
