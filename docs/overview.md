# プロジェクト概要

## 基本情報

- プロジェクト名: TODO Kanban Web
- 目的: タスクをグループ単位で管理するWebアプリケーション
- 対象環境: Docker Compose + Flask + SQLite + TypeScript
- 状態: 実装完了

## 主要機能

- タスク/タスクグループ管理（CRUD）
- タスクセットテンプレートによる一括登録
- 通常モード/かんばんモードの切り替え表示
- 担当者マスタ管理
- 管理者によるユーザー管理
- 営業日計算（タスクセットの作業日自動算出）

## 技術スタック

| 層 | 技術 |
|----|------|
| フロントエンド | TypeScript, SCSS, Webpack |
| バックエンド | Flask (Python 3.11) |
| データベース | SQLite3 |
| コンテナ | Docker Compose |
| テスト | pytest (330テスト), Jest (183テスト) |

## 関連ドキュメント

### 要件ドキュメント

| ファイル | 内容 |
|---------|------|
| [requirements/01_機能要件.md](requirements/01_機能要件.md) | 機能要件定義 |

### 設計書

| ファイル | 内容 |
|---------|------|
| [Designs/00_全体設計書.md](Designs/00_全体設計書.md) | システム全体設計 |
| [Designs/01_フロントエンド設計書.md](Designs/01_フロントエンド設計書.md) | フロントエンド設計 |
| [Designs/02_バックエンド設計書.md](Designs/02_バックエンド設計書.md) | バックエンド設計 |
| [Designs/03_データベース設計書.md](Designs/03_データベース設計書.md) | データベース設計 |
| [Designs/04_画面設計書.md](Designs/04_画面設計書.md) | 画面設計・業務ルール |
| [Designs/05_営業日計算ロジック.md](Designs/05_営業日計算ロジック.md) | 営業日計算ロジック仕様 |
| [Designs/06_APIリファレンス.md](Designs/06_APIリファレンス.md) | APIリファレンス |

### 技術メモ

| ファイル | 内容 |
|---------|------|
| [TechnicalNotes/01_E2Eテスト手順書.md](TechnicalNotes/01_E2Eテスト手順書.md) | E2Eテスト手順 |
| [TechnicalNotes/02_日本時間対応.md](TechnicalNotes/02_日本時間対応.md) | 日本時間での日付表示対応 |
| [TechnicalNotes/completed_date_edit_feature.md](TechnicalNotes/completed_date_edit_feature.md) | 完了日編集機能の実装 |

## ディレクトリ構造

```
todokanban-web/
├── docker-compose.yml           # Docker Compose設定
├── .env                         # 環境変数
├── README.md                    # プロジェクト説明・起動手順
├── docs/                        # ドキュメント
│   ├── overview.md              # プロジェクト概要（本ファイル）
│   ├── requirements/            # 要件ドキュメント
│   ├── Designs/                 # 設計書
│   └── TechnicalNotes/          # 技術メモ
├── frontend/                    # フロントエンド
│   ├── src/
│   │   ├── components/          # UIコンポーネント
│   │   ├── types/               # 型定義
│   │   ├── utils/               # ユーティリティ
│   │   ├── styles/              # スタイル（SCSS）
│   │   ├── main.ts              # メイン画面エントリーポイント
│   │   └── admin.ts             # 管理画面エントリーポイント
│   ├── package.json
│   ├── webpack.config.js
│   └── tsconfig.json
├── todokanban-files/            # Flaskアプリケーション
│   ├── app/
│   │   ├── database/            # データベース関連
│   │   ├── repositories/        # リポジトリ層
│   │   ├── routes/              # APIルート
│   │   └── utils/               # ユーティリティ
│   ├── templates/               # HTMLテンプレート
│   ├── static/                  # 静的ファイル（ビルド出力先）
│   ├── tests/                   # テストコード
│   ├── config/
│   │   └── requirements.txt     # Python依存関係
│   └── Dockerfile
├── db/                          # データベース永続化
│   └── todokanban.db
└── logs/                        # ログファイル
    └── app.log
```

## クイックスタート

### 開発環境

```bash
# フロントエンドビルド
cd frontend && npm run build && cd ..

# Docker起動
docker compose up -d

# データベース初期化
docker compose exec backend python -m app.database.init_db

# アクセス
# http://localhost:8080/todokanban/
# デフォルト管理者: admin / admin
```

### テスト実行

```bash
# バックエンドテスト
docker compose exec backend pytest

# フロントエンドテスト
cd frontend && npm test
```
