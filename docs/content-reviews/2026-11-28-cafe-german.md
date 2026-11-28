# AI提案 — カフェ・レストランのドイツ語記事 G031

作業日：2026年11月28日。Issue #548。編集者：J-Connect編集部（AI支援）。

## 対象・基点・重複確認

- main：34a9e0f1476df4e5c01839dd0b0a528910f0a074。ブランチ：malu/cafe-german-article-20261128。
- 新規記事：/germany/ja/learn-german/cafe-restaurant-phrases/。
- AGENTS.md、記事標準、一次情報レビュー基準、制作・画像ワークフロー、既存のLearn German 30本と公開URLを確認。
- 未完了PR #495、#505、#542、#543、#545、#547とIssueを確認。同一主題の独立した記事・作業は見当たらない。既存の買い物記事は変更しない。
- タイトル、要約、canonical、画像、検索、サイトマップ、ハブ、ホームを標準生成で同期。4本の既存Learn Germanページは自動関連記事の差し替えのみ。ホームの開催中イベント表示日は編集基準日により11月28日へ進む。生成ブロックは手編集しない。

## 記事の内容と検証範囲

日本語読者のA1〜A2向けに、注文・相手の質問への返答・店内か持ち帰りか・聞き返し・注文の訂正・カード払い・別会計を整理。全ドイツ語文例に和訳を付け、架空の会話2本、4格の要点、3分練習と解答、つまずき例を追加した。

Deutsche Welleの一次教材[Deutschtrainer 54「Im Restaurant」語彙PDF](https://static.dw.com/downloads/59710887/deutschtrainer-054-im-restaurant-wortschatz-englisch.pdf)を2026年11月28日に開き、注文と会計、まとめ払い・別払いの表現を確認。原教材の全文や対話は転載せず、独自例を作成した。別のGoethe PDFは取得できず、確認済みの出典として掲載していない。

会話の7,20ユーロは架空の学習例と明記。カード・別会計の可否、注文場所、実際の価格は店ごとに確認する。チップ率や食物アレルギーの安全性、法制度は扱わない。未確認の体験・店舗・人物を捏造せず、個人情報は使用しない。review.statusはneeds_reviewとし、独立したレビューや母語話者の監修済みとは表示しない。

## 画像・容量・アクセシビリティ

- 主画像：内蔵画像生成で独自のカフェ会話イラストを作成。実在の写真として扱わず、代替テキスト・画像直下にAI開示を追加。
- 最初の細かい質感の案は容量上限を超えたため採用せず、同じ架空場面を簡潔な描画へ編集。最終WebPは1200×675、768×432、480×270、合計43,876バイト。元の画質と圧縮後を目視確認した。
- 本文：注文・聞き返し・会計を縦型に示す独自SVG（2,083バイト）。title、desc、role=img、aria-labelledbyと本文の同等情報を備える。主画像を再掲しない。
- 新規画像合計45,959バイト。既存画像・容量予算は変更せず、総容量61,497,198バイトが上限61,500,000バイト以内であることを確認。
- JPEGのSNS用派生画像は容量制約のため同梱しない。既存の生成仕様によりog:imageとTwitter画像は主WebPを参照する。一部SNSのJPEG優先プレビューには制約が残る。
- 一覧サムネイル、記事上部、本文図解の縮小表示を確認。360px／1440pxで表示画像の読み込み失敗0件、横方向のはみ出しなし、axeのWCAG A／AA違反0件。AI開示、canonical、H1一つも確認した。自動検証は完全な人手監査の代わりではない。

## 実行した確認

- npm ci --ignore-scripts --no-audit --no-fund：成功。依存関係の定義は変更しない。
- npm run build、npm run validate：成功。38検証群、313 HTML、サイトマップ244 URL。
- メタデータ日付の回帰チェック、git diff --check、内部リンク4種類の対象、SVGのXML構文：成功。
- 新記事が記事HTML・ハブ・ホーム・検索・サイトマップへ反映されることを確認。
- 標準Playwright Chromiumの取得はHTTP 403。リポジトリ外に@sparticuz/chromium 158.0.0を一時導入し、元のPlaywrightスイート・画面設定を維持して実行ファイル、起動引数、絶対パス、worker数のみ調整。147件成功、スイート定義の3件スキップ、失敗0件（4.6分）。独自の360px／1440px確認も成功。
- 最終コミットのGitHub Actions（標準Chromium）を別途確認し、保護ルールの外部承認後に既存のPagesデプロイと公開SHA・記事・画像を確認する。

## 公開条件と残る制約

GitHub接続はmariaortegacとして読み書き・PR作成を利用でき、取得したリポジトリ権限にはadmin/maintain/push/pull/triageがある。Protect mainはPRと外部承認1件を要求する。管理者の例外権限が表示されても、この作業では承認を省略しない。承認前の本番公開は行わない。

他のPRが先にマージされたら最新mainから共通生成物を再生成し、画像の総容量も再確認する。公開前に必要なレビューとCIが揃わなければ、公開待ちと明記する。Cloudflareのアクセスやインフラ変更は不要。追加の有料API、課金設定、新たな定期処理、デプロイworkflow・権限変更はない。

## 主画像の生成記録

内蔵画像生成を使用し、外部の写真・著作物は取得しない。最終配置：assets/img/learn-german/cafe-restaurant-phrases.webpと480w／768wの派生ファイル。図解はassets/images/learn-german/cafe-conversation-steps.svg。

初回の生成指示（最終採用前の原案）：

> Use case: illustration-story. Asset type: 16:9 editorial cover for J-Connect Global, a Japanese-language article about ordering and paying in German at a cafe. Create a polished contemporary editorial illustration with subtle paper texture: an adult customer calmly ordering a cup of coffee from a friendly cafe server at a counter. Make the two people, their clear conversational gestures, one ceramic cup and a simple card payment terminal the large central visual subjects, readable as a 240px thumbnail. Quiet cafe interior, refined navy, teal and warm terracotta accents, natural human proportions and hands, welcoming everyday atmosphere. Wide landscape composition with important subjects inside the central 75 percent for responsive crops. Unmistakably an illustration, not a documentary photograph. No text, letters, numbers, logos, watermarks, menus with writing, readable screens or decorative diagrams. An original imaginary scene, no identifiable real venue or person.

最終採用画像への編集指示：

> Use case: style-transfer. Edit target: the supplied J-Connect cafe cover illustration. Preserve the subject and friendly ordering conversation between the customer and cafe server, ceramic coffee cup and payment terminal, wide landscape composition, and clearly illustrated imaginary scene. Change the rendering into a refined clean flat-color editorial illustration for a tightly compressed website asset: only solid color shapes, smooth simple contours, no paper texture, grain, noise, hatch shading, complex plants, photographic detail or gradients. Simplify the background to plain light wall, one teal panel and one simple pendant lamp. Use restrained navy, teal, terracotta and warm neutral colors. Keep natural proportions and hands and large central subjects readable at thumbnail size. No words, letters, logos, watermark or readable screens. 16:9.
