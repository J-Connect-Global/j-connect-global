# J-Connect Experience Engine — v1 開発レビュー（公開前）
 
## 目的・スコープ
既存の年越し・NRWカーニバルの演出は現状維持。新エンジンは記事固有の任意モジュールであり、サイトの外観設定／Univitaのプリセットを変更しない。既存の生成HTML、記事レジストリ、広告、認証、外部サービスは変更しない。公開承認前は `tools/experience-preview.html`（Pages artifact対象外）で10種類を確認する。アセット自体は共通基盤として準備するが、記事からは読み込まない。この段階は実装済みの試作であり、10種の実記事への展開完了ではない。

## 構成
- `assets/js/jconnect-experience.js`: 依存なしのエンジン。明示的な mount と destroy、単一の短時間季節オーバーレイ、DPR/粒子数制限、可視性・Escape・停止・reduced motion対応。
- `assets/css/jconnect-experience.css`: jcx名前空間に限定。読み込む記事のCSS・JS・shell総量を現行のartifact検証で管理。
- `tools/experience-preview.html` と `tools/experience-preview.js`: 独立した日英レビュー用ギャラリー。16州のスタンプは別のdemo用キーで保存。
- `scripts/browser-tests/experience-engine.english-edition.mjs`: 3種類の既存Chromiumプロジェクトで日英、10秒、描画実画素、5秒、停止、比較、地図、経路、保存、reduced motion、既存演出の分離を検査。

## モジュールと記事候補（承認・素材確認後）
| ID | 体験 | 候補／必要な確認 |
|---|---|---|
| snow | 雪と光 | events/germany-christmas-markets-2026、シーズンに合わせて有効化 |
| sakura | 桜吹雪 | ボンの桜特集が用意できた際。現行記事URLを未確定のまま作らない |
| japan | 日本デー | events/japan-day-duesseldorf |
| easter | 春の目覚め | イースター特集の新規または既存記事を確認 |
| autumn | 黄金色の紅葉 | living/nrw-nature-relax-guide の秋向け特集、常時適用は避ける |
| map | 生きている地図 | 旅行ハブ。都市データ・既存URLを照合。現在は模式図 |
| history | タイムトラベル | living/berlin-weekend-trip。年代・地点・ライセンス確認済みの写真を前後に指定。試作は明記した模式イラスト |
| cinema | シネマティックスクロール | living/rhine-river-relax-guide。既存の権利確認済み写真を指定 |
| route | 動く旅行ルート | living/germany-train-travel-guide。実際の経路・所要時間は検証済みデータに置換。試作は模式図 |
| passport | デジタルパスポート | 各州案内。既読・発見スタンプを明示操作で保存。実訪問の証明ではない |

## 記事への接続契約（次の承認ゲート）
記事生成側で明示的なスラッグ allowlist と正本の素材・日英データを選択し、専用の空の要素を生成する。対象記事のみ CSS/JSを読み込み、`JConnectExperience.mount(container,{ type, lang, ...data })` を呼ぶ。季節のみ `autoplay:true` を選べる。承認されていない記事・行政/医療等にはロードしない。ページごとに既存のCSS容量とshell上限を確認し、必要ならモジュール単位の小さな分割アセットを生成する（制限緩和や遅延読込で上限回避をしない）。実写真を設定する `history.before/after` と `cinema.image` には src, alt を指定し、図注・出典は記事原稿側に保持。ルート/地図の情報は模式図として明示し、実経路を示す場合は検証済み座標とデータに差し替える。地図/ルートの cities/stops は name, description, url の日英オブジェクト、地図は x/y%を明示。パスポートは state (2文字の州ID) を指定。localStorage は明示操作した端末内の記録のみ、別アカウント・サーバ同期なし。利用者が既読/発見を主張する操作と実際の旅行を区別。解除・リセットを用意する。署名済み広告や既存アニメーションに影響させない。

## 公開条件
1. プレビューのレビュー・採用する記事と時期・素材の承認。
2. 記事接続用の別変更を標準ビルドで生成、差分・既存の花火と紙吹雪・アクセシビリティ・予算をCIで検証。
3. オーナーの明示承認後にのみマージ・デプロイ、manifest SHAおよび日英実画面の確認。
外部API、課金、追加契約なし。アセット・本文・写真の無断変更なし。
