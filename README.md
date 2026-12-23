# オオギリ検定

AIがあなたのお笑いセンスを診断するSNS世代向けエンタメアプリ

[![React Native](https://img.shields.io/badge/React%20Native-0.81-blue.svg)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-54.0-black.svg)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-2.89-green.svg)](https://supabase.com/)

## 概要

オオギリ検定は、AIがあなたのお笑いセンスを診断するエンタメアプリです。お題に回答すると、Gemini AIが**お笑い偏差値・上位割合の目安・お笑いタイプ・4軸（創造力／毒舌力／シュール力／共感力）**を診断。AI審査員（ラナ／モモ／ミュー）がコメントし、結果は**SNSシェア画像**としてワンタップで投稿できます。

ダーク×ネオン（紫→ピンク）の世界観で、MBTI × Spotify Wrapped × TikTok診断のような体験を目指しています。

**URL**: https://www.ogirihub.com/

## 主な機能

### ゲームモード
- **診断モード**: Gemini AIが多様なジャンルからお題を自動生成
- **写真で一言モード**: Unsplash APIからランダムな写真を取得し、一言回答をAI採点

### AI診断（採点結果）
- **お笑い偏差値**: 100点満点のスコアを偏差値・上位割合の目安に変換して表示
- **お笑いタイプ診断**: 「天才ひらめき型」などAIがセンスを命名
- **4軸スコア**: 創造力／毒舌力／シュール力／共感力を★で可視化
- **AI ANALYSIS**: Spotify Wrapped風の一言分析
- **AI審査員**: ラナ／モモ／ミューが結果に応じてコメント＆ヒント
- **採点基準表示**: いつでも採点基準を確認可能

### ユーザー機能
- **ゲストプレイ**: ログイン不要で即プレイ可能
- **ユーザー登録**: メールまたはGoogleアカウントでログイン
- **パスワードリセット**: メールでパスワードリセット可能
- **プロフィール編集**: ニックネームの変更が可能
- **ログインエラー表示**: 失敗理由を日本語で表示

### お題投稿機能
- **お題の投稿**: ユーザーが自分で考えたお題を投稿可能
- **AI採点**: 投稿されたお題をAIが採点し、理由も表示
- **ストック機能**: 86点以上のお題は自動的にストックに追加
- **投稿者表示**: ストックされたお題には投稿者のニックネームと点数を表示

### ランキング・共有
- **あるある採点 TOP100**: カード型ランキング。順位に応じて称号（殿堂入り／天才／秀才／実力派）とバッジ（👑🥈🥉🔥⭐✨）を表示
- **人気お題ランキング**: 挑戦者数の多いお題TOP100を表示
- **お題に再挑戦**: ランキングから同じお題に挑戦可能
- **回答時間計測**: 同点の場合は回答時間が短い方が上位
- **SNSシェア画像の自動生成**: 診断結果を縦長カード画像（Instagram／TikTok比率）に書き出し、Web Share API対応端末ではワンタップ共有、非対応では画像ダウンロード
- **X（Twitter）テキスト投稿**: 偏差値・タイプ付きのテキストをワンタップ投稿

## 採点基準

テキストと写真を共通の基準で採点します。AIが各項目の点数と講評を返し、サーバーが上限と加点を反映します。

| 観点 | 配点 | 説明 |
|------|------|------|
| 日常の観察 | 40点 | 目に浮かぶ仕草や、つい出てしまう一言があるか |
| 本音への共感 | 25点 | 気まずさや見栄、ささやかな気遣いに心当たりがあるか |
| 笑いのひねり | 20点 | 少し意外で、思わず納得するオチがあるか |
| お題との相性 | 15点 | このお題や写真だからこそ笑えるか |

- 言葉遊びだけなら最高30点、一般論や説明だけなら最高45点。人物の本音も見えるダジャレは一律に制限しません。
- 瞬発力検定だけ最大5点を加点します。各回答の上限と100点は超えません。
- 生成AIが作った回答は自己申告で練習扱いとなり、得点は半分（端数切り捨て）です。ランキングと履歴には保存しません。文章から作者を推測する機能はありません。
- 新しい採点の講評は「【あるある採点】」で始まります。`/api/rankings` はこの世代の記録のみで高得点、人気お題、個人の全国順位を集計します。以前の記録は削除せず、個人の履歴と段位に残します。
- 採点とランキングのテストは `node --test tests/*.test.cjs` で実行できます。

## 技術スタック

- **フロントエンド**: React Native with Expo (Web)
- **言語**: TypeScript
- **AI**: Google Gemini API（テキスト＆画像認識）
- **写真**: Unsplash API
- **バックエンド**: Supabase (PostgreSQL)
- **認証**: Supabase Auth（メール認証、Google OAuth）
- **ナビゲーション**: React Navigation

## セットアップ

### 必要な環境

- Node.js (v16以上)
- npm
- Supabaseアカウント
- Google Gemini APIキー
- Unsplash APIキー（写真で一言モード用）

### インストール手順

1. リポジトリをクローン

```bash
git clone https://github.com/takeruts/ogiri-app.git
cd ogiri-app
```

2. 依存パッケージをインストール

```bash
npm install
```

3. 環境変数の設定

`.env.example`を`.env`にコピーし、認証情報を設定します。

```bash
cp .env.example .env
```

`.env`ファイルに以下の情報を記入:

```
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
EXPO_PUBLIC_GEMINI_API_KEY=your_gemini_api_key
EXPO_PUBLIC_UNSPLASH_ACCESS_KEY=your_unsplash_access_key
```

4. Supabaseのデータベース設定

Supabase SQL Editorで以下のSQLファイルを順番に実行:

```
supabase/migrations/create_game_history.sql
supabase/migrations/002_update_schema.sql
supabase/migrations/003_nickname_and_rankings.sql
```

5. アプリの起動

```bash
# Web ブラウザ
npm run web
```

## プロジェクト構成

```
ogiri-app/
├── src/
│   ├── contexts/         # React Context (認証)
│   ├── lib/              # ライブラリ設定 (Supabase)
│   ├── navigation/       # ナビゲーション設定
│   ├── constants/        # テーマ（theme.ts: ダーク診断パレット＋diagトークン）
│   ├── utils/            # ユーティリティ
│   │   └── shareImage.ts       # 診断結果の縦長シェア画像をCanvasで生成
│   ├── services/         # サービス層
│   │   ├── geminiService.ts    # Gemini API連携（採点＋お笑いタイプ／4軸／分析）
│   │   ├── unsplashService.ts  # Unsplash API連携
│   │   └── nicknameService.ts  # ニックネーム管理
│   └── screens/          # 画面コンポーネント
│       ├── HomeScreen.tsx       # ホーム画面
│       ├── GameScreen.tsx       # 診断モード
│       ├── PhotoGameScreen.tsx  # 写真で一言モード
│       ├── HistoryScreen.tsx    # ランキング・履歴画面
│       ├── MyPageScreen.tsx     # マイページ
│       ├── ProfileEditScreen.tsx # プロフィール編集
│       ├── AuthScreen.tsx       # 認証画面
│       ├── LoginScreen.tsx      # ログイン（Google対応・エラー表示）
│       └── SignUpScreen.tsx     # 新規登録
├── supabase/             # データベースマイグレーション
├── public/               # 静的ファイル
├── scripts/              # ブランド画像生成（generate-icons.js）／プレビュー
├── App.tsx               # アプリエントリーポイント
└── package.json          # 依存関係
```

## データベーススキーマ

### 主要テーブル

- **game_history**: ゲーム結果（お題、回答、スコア、回答時間）
- **user_profiles**: ユーザープロフィール
- **nicknames**: ニックネーム管理（ユニーク制約）

### ビュー

- **top_scores**: 高得点TOP100
- **popular_topics**: 人気お題TOP100
- **topic_rankings**: お題別ランキング
- **user_rankings**: ユーザーランキング

## セキュリティ

- Row Level Security (RLS) によるデータアクセス制御
- ニックネームの一意性をデータベースレベルで保証
- 匿名ユーザーはデバイスIDで識別

## ライセンス

ISC

## 開発者

オオギリ検定開発チーム
