# CLAUDE.md — ニンニン求人サイト (ninnin-recruit-demo)

## §0 Bootstrap（起動チェックリスト）
作業開始前に必ず以下を実施:
1. `git log --oneline -n 10` で直近の変更を確認
2. `css/custom.css` の `:root` CSS変数を確認（デザイントークンの正本）
3. 4ページ構成を把握: `index.html`（TOP）/ `jobs.html`（募集要項）/ `interview.html`（インタビュー）/ `entry.html`（応募フォーム）
4. `js/main.js` の初期化関数一覧を確認（機能の全体像）

## §1 コンテキスト管理
- **Single Focus:** 1機能/1タスクに集中。同時に複数の大規模変更を行わない。
- **/compact 運用:** 1機能完了ごとに `/compact` を実行してコンテキストを整理。
- **ファイル読込制限:** HTML は1セッション2ファイルまで同時に読み込む（各ファイルが大きいため）。
- **コミット単位:** 1機能 = 1コミット。4ページ一括変更時もまとめて1コミット。
- **並列エージェント活用:** 独立したCSS/JS/HTML改修はサブエージェントを同時起動。大きなファイル変更はサブエージェントに委任。
- **ファイル規模の目安（2026-03時点）:**
  - `css/custom.css`: ~2,660行 / `js/main.js`: ~850行
  - `index.html`: ~1,030行 / `jobs.html`: ~910行 / `interview.html`: ~505行 / `entry.html`: ~503行

## §2 鉄のルール
1. **HTML Valid:** `<!DOCTYPE html>`, `<html lang="ja">`, 適切な `<head>` メタ情報を必ず含める。閉じタグ漏れ禁止。
2. **Tailwind + Custom CSS 分離:**
   - レイアウト・スペーシング → Tailwind ユーティリティクラス（事前ビルドの `css/tailwind.css`・2026-10-15 に CDN から切替）
   - ブランド固有スタイル・コンポーネント → `css/custom.css`（CSS変数 + BEMライクなクラス名）
   - HTML / main.js / build-stores.mjs で**新しい Tailwind クラスを使ったら `npm run build:css` で作り直し**、全ページの `tailwind.css?v=` を上げる（作り直さないとそのクラスは効かない）。テーマ設定は `tailwind.config.js`
   - `tailwind.css` の link は `custom.css` の**後ろ**に置く（CDN 時代と同じ優先順位）
3. **JS 1ファイル集約:** JavaScript は `js/main.js` に集約。外部ライブラリ追加禁止。
4. **4ページ統一:** ヘッダー・フッター・ナビゲーション・フローティングCTA は4ページで完全同一にすること。
5. **画像参照:** 画像は `img/` ディレクトリから参照。存在しない画像パスを書かない。プレースホルダーは `https://placehold.co/` を使用。
6. **言語:** 思考・説明・報告は全て日本語。コミットメッセージのみ英語（feat/fix/chore 等のプレフィクス付き）。
7. **No Guessing:** 推測禁止。既存コードを読んでパターンを確認してから変更すること。

## §3 プロジェクト構造
```
ninnin-recruit-demo/
├── index.html          # TOP（会社紹介・特徴・店舗一覧・実績数字・インタビュー抜粋・FAQ）
├── jobs.html           # 募集要項（正社員・アルバイトの職種別詳細条件テーブル）
├── interview.html      # スタッフインタビュー（Q&A形式・1日の流れ・写真ギャラリー）
├── entry.html          # 応募フォーム（バリデーション付き・応募の流れ説明）
├── css/
│   └── custom.css      # ブランドスタイル（CSS変数・全コンポーネント定義・アニメーション・a11y）
├── js/
│   └── main.js         # 全JS（ヘッダー・メニュー・スクロール・フォーム・カウントアップ等）
├── img/                # 画像アセット（現在は未使用。プレースホルダーは placehold.co を使用）
└── .claude/
    ├── settings.json   # プロジェクト権限設定
    ├── LEARNINGS.md    # 自己改善ログ（/retro が蓄積）
    └── commands/       # Claude Code スキル定義（11スキル）
```

## §4 テックスタック & デザイントークン

**テックスタック:**
- HTML5 + Tailwind CSS（事前ビルド `css/tailwind.css`・`npm run build:css`）+ Custom CSS + Vanilla JS
- フォント: Google Fonts は Zen Kaku Gothic New（700/900・見出し）と Sora（数字）だけ。本文は端末の日本語フォント（2026-10-15 に Noto Sans JP の Web フォントを外した・広告流入の 9 割がスマホのため）
- デプロイ: GitHub Pages (master push)

**カラーパレット（`:root` CSS変数）:**

| 変数名 | 値 | 用途 |
|--------|-----|------|
| `--color-primary` | `#FFCB05` | ブランドイエロー（CTA・アクセント） |
| `--color-primary-dark` | `#B8930A` | ホバー・テキスト用ダークイエロー |
| `--color-primary-light` | `#FFF7CC` | 背景ハイライト |
| `--color-accent` | `#E8380D` | 警告・必須マーク用レッド |
| `--color-secondary` | `#1B2A4A` | ネイビー（ヘッダー・フッター・ヒーロー背景） |
| `--color-text` | `#1D1D1B` | 見出しテキスト |
| `--color-body` | `#333` | 本文テキスト |
| `--color-bg` | `#fff` | ページ背景 |
| `--color-bg-alt` | `#F5F5F0` | セクション交互背景 |
| `--color-border` | `#C8C8C0` | ボーダー・区切り線 |
| `--color-dark` | `#1A1A1A` | フッター背景 |

**フォント:**

| 変数名 | フォント | 用途 |
|--------|---------|------|
| `--font-heading` | Zen Kaku Gothic New | 見出し（font-weight: 900） |
| `--font-body` | 端末の日本語フォント（ヒラギノ / Noto Sans CJK / メイリオ） | 本文 |
| `--font-num` | Sora | 数字・英字ラベル |

**ブレイクポイント:**

| 名称 | 幅 | 用途 |
|------|-----|------|
| Mobile | `max-width: 767px` | スマートフォン（1カラム、フローティングCTA表示） |
| Tablet | `768px - 1023px` | タブレット（2カラムグリッド） |
| Desktop | `min-width: 1024px` | デスクトップ（フルレイアウト） |

## §5 コーディング規約

**HTML:**
- セマンティックタグ使用: `<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`, `<article>`
- 全画像に `alt` 属性必須（装飾画像は `alt=""` + `aria-hidden="true"`）
- ID命名: `kebab-case`（例: `mobile-menu`, `entry-form`）
- Tailwind クラスの順序: レイアウト → スペーシング → タイポグラフィ → カラー → 装飾

**CSS（custom.css）:**
- コンポーネント名: `kebab-case`（例: `.feature-card`, `.hero-cta-primary`）
- セクション区切り: `/* ========== SECTION NAME ========== */` コメント
- レスポンシブ: モバイルファーストではなく、デスクトップ基準 → `@media (max-width)` でモバイル対応
- アニメーション: `--transition: 0.2s ease` / `--transition-mid: 0.3s ease` のCSS変数を使用
- スクロールアニメーション: `.fade-in`, `.slide-up`, `.slide-left`, `.slide-right`, `.scale-in` + `.visible`

**JavaScript（main.js）:**
- DOMContentLoaded で全 `init*()` 関数を呼び出す単一エントリポイント
- 関数命名: `init` + 機能名（camelCase）（例: `initStickyHeader`, `initMobileMenu`）
- `prefers-reduced-motion` を必ず尊重（アニメーション・スクロール）
- Intersection Observer パターンでスクロール連動処理
- `{ passive: true }` でスクロールイベントを登録
- **現在の init 関数一覧（14個・2026-10-15 にパララックス/カードチルト/パーティクル/カウントアップを削除）:**
  `initStickyHeader`, `initMobileMenu`, `initSmoothScroll`, `initScrollAnimations`,
  `initFloatingCTA`, `initClarityEvents`, `initTelTracking`, `initFormValidation`, `initPageTopButton`,
  `initStaggerReveal`, `initMagneticButtons`, `initFAQAccordion`, `initActiveNavHighlight`, `initScrollProgress`

## §6 SEO & アクセシビリティ

**SEO:**
- 各ページに固有の `<title>` と `<meta name="description">`
- OGP メタタグ（og:title, og:description, og:image, og:url）完備
- JSON-LD 構造化データ: Organization + JobPosting（求人情報）
- `<link rel="canonical">` で正規URL指定
- `<meta name="robots" content="index, follow">`

**アクセシビリティ（WCAG 2.1 AA 準拠）:**
- スキップリンク: `.skip-link` でメインコンテンツへジャンプ
- フォーカス管理: `*:focus-visible` にアウトライン（`--color-primary`）
- フォーカストラップ: モバイルメニュー内でTab循環
- `aria-expanded`, `aria-hidden`, `aria-label` でモバイルメニュー状態を通知
- フォームエラー: `aria-invalid`, `aria-describedby`, `role="alert"`, `aria-live="polite"`
- `prefers-reduced-motion: reduce` でアニメーション完全無効化
- タッチターゲット: モバイルで最小 44px
- `.sr-only` クラスでスクリーンリーダー専用テキスト
- コントラスト比: テキスト/背景で4.5:1以上を確保

## §7 ドメイン知識

**会社情報:**
- 会社名: 株式会社NINJA（設立 2021年6月10日・1号店は 2022年6月の秋葉原・募集主の所在地 〒101-0021 東京都千代田区外神田3-8-7 フジビル2F＝公式サイトの特定商取引法のページ）
- ブランド名: ニンニン（ポケモンカード専門店）
- 採用ダイヤル（2026-12-23 NINJA 指定・build-stores.mjs の TEL_AREAS が正本）: 秋葉原・中野・横浜 03-4363-7710／池袋・大宮 03-6907-2134／大阪 06-6647-3383
- 受付時間: 年中無休 / 13:00〜20:00
- 従業員数: 50名以上

**店舗一覧（正本は `data/stores.json`。2026-12-27 時点で登録 13 件＝営業中 11・OPEN予定 2〔2nd・心斎橋〕、募集中 10。下は抜粋）:**

| 店舗名 | エリア | 住所 |
|--------|--------|------|
| ニンニン秋葉原店 | 東京・秋葉原 | 千代田区外神田3-8-7 フジビル2F |
| ニンニン秋葉原2号店 | 東京・秋葉原 | 千代田区外神田3-15-15 麻野ビル2F |
| ニンニン中野店 | 東京・中野 | 中野区中野5-60-6 中野サンモール共同ビル4F |
| ニンニン池袋店 | 東京・池袋 | 豊島区東池袋1-23-13 第一岡村ビル3階 |
| ニンニン大阪日本橋店 | 大阪・日本橋 | 浪速区日本橋3-8-26 稲原ビル1階 |
| ニンニン大阪日本橋2号店 | 大阪・日本橋 | 浪速区日本橋西1丁目2-25 St難波ビル2F |
| トレレン秋葉原店 | 東京・秋葉原 | 千代田区外神田3-10-6 ホープビル5F（レンタルショーケースの店・雇用主は合同会社ザデイマインド） |

**募集職種:**
- 正社員: 店舗スタッフ
- アルバイト: 店舗スタッフ
- 共通: 未経験歓迎、社員割引なし、交通費一部支給（上限あり）
- jobs.html の目印クラス（build-stores.mjs が読む）: `jobs-only`＝募集要項ページだけの注記／`ninja-only`／`ninja-row`＝株式会社NINJA の条件の札／表の行（トレレンのページでは消える）／`recruiter`＝募集主の欄（トレレンのページでは差し替え）
- 手書きページ（index・jobs・entry）の「東京・大宮・大阪の10店舗」は募集中の店の数。店を増やした・止めたら直す（build-stores.mjs が数の違いで止まる）

## §8 デプロイ & ローカル確認
- **ホスティング:** GitHub Pages
- **リポジトリ:** `YuyaSuzuki117/ninnin-recruit-demo`
- **本番URL:** `https://yuyasuzuki117.github.io/ninnin-recruit-demo/`
- **デプロイ方法:** `master` ブランチへの push で自動デプロイ
- **ローカルサーバー:** `npx http-server -p 8765`（http://localhost:8765）
- **デプロイ前チェック:**
  1. 全4ページをローカルで開いてリンク切れ確認
  2. ヘッダー/フッター/ナビが4ページで同一か確認
  3. モバイル表示を確認（375px 幅）— Playwright MCP で `/visual-check` 推奨
  4. コンソールエラー 0件を確認
  5. コミットメッセージは英語プレフィクス付き（feat/fix/chore/refactor/style）

## §9 利用可能スキル（/コマンド）

| スキル | 用途 |
|--------|------|
| `/a11y-check` | WCAG 2.1 AA アクセシビリティ検証 |
| `/consistency-check` | 4ページ間の整合性チェック |
| `/mobile-check` | モバイル対応検証 |
| `/page-audit` | ページ品質監査 |
| `/perf-check` | パフォーマンス検証 |
| `/seo-verify` | SEO 検証 |
| `/deploy` | コミット + プッシュ + デプロイ確認 |
| `/visual-check` | Playwright MCP でデスクトップ/モバイル目視QA |
| `/sync-pages` | 4ページ共通要素（ヘッダー/フッター/ナビ）の同期 |
| `/design-tokens` | デザイントークン一覧表示・更新 |
| `/retro` | 振り返り→ハーネス自己改善（学びを分類し CLAUDE.md/コマンド/LEARNINGS へ反映） |

## §10 自己改善ループ（Self-Improvement Loop）

このハーネスは**固定の手順書ではなく、運用しながら自分を直していく仕組み**として設計する。
手順をガチガチに縛らず、不変条件の中で Claude が最善手を選び、ズレに気づいたら手順そのものを更新する。

### 不変条件（hard）と 既定値（soft）の区別

すべてのルールを同じ重さで守ろうとすると動きが鈍る。守るべき強度を2段に分ける:

- **不変条件（hard・絶対に守る — 破ると壊れる）**
  - §2-1 HTML Valid（DOCTYPE / lang / 閉じタグ）
  - §2-4 4ページ統一（ヘッダー/フッター/ナビ/フローティングCTA）
  - §2-7 No Guessing（読んで確認してから変更）
  - §6 アクセシビリティの WCAG 2.1 AA 必須項目（alt / フォーカス / コントラスト）
- **既定値（soft・効率のための既定。理由があれば外してよい）**
  - §1 ファイル読込2ファイル制限 / コミット単位「1機能=1コミット」
  - §5 Tailwind クラスの並び順 / コンポーネント命名の細部
  - 各コマンドの手順の順番（実態に合わなければ並べ替え・スキップ可）

soft を外したときは、なぜ外したかを `/retro` で記録する。常態的に外すなら、それは soft の定義が古い合図 → ルール側を直す。

### ループの回し方

```
作業 → /retro → 学びを分類（invariant / gotcha / command-fix / fact / loosen）
     → ハーネスへ最小 diff で反映 → .claude/LEARNINGS.md に蓄積
```

### いつ回すか
- 1機能を完了したとき（`/compact` の前後）
- コマンドの手順が実態とズレた／足りないと気づいたとき
- 新しい罠を踏んだとき（同じ失敗を二度しないため）
- CLAUDE.md の事実（行数・店舗数・init 関数一覧）が古くなったと気づいたとき

### 蓄積先
- `.claude/LEARNINGS.md` — 日付つきの学びログ。次回 `/retro` で CLAUDE.md / コマンドへ昇格する候補。
- ハーネスを**太らせない**こと。重複する学びは既存記述を更新し、古い手順・効かない制約は削るか soft に格下げする。
