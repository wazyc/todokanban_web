# TODO Kanban Web

タスクをグループ単位で管理するWebアプリケーションです。

![TODO Kanban Web](docs/Designs/UI_images/かんばんモード.png)

## 機能

- タスク/タスクグループの管理
- 通常モード/かんばんモードの切り替え
- タスクセットテンプレート
- 担当者マスタ管理
- 管理者によるユーザー管理

## 技術スタック

- バックエンド: Flask (Python 3.11+) + Gunicorn WSGI Server
- フロントエンド: TypeScript + SCSS
- データベース: SQLite3
- インフラ: Docker Compose

## 環境構築

### 前提条件

- Docker / Docker Compose
- Node.js (フロントエンド開発用)

### 起動手順

1. 環境変数の設定（必要に応じて編集）

```bash
cp .env.example .env
# .envを編集
```

2. フロントエンドのビルド

```bash
cd frontend
npm install
npm run build
```

3. Docker Composeで起動

```bash
docker-compose up -d
```

コンテナ起動時に、エントリーポイントスクリプトが自動的にログとDBディレクトリのパーミッションを修正します。

4. ブラウザでアクセス

```
http://localhost:8080/todokanban/
```

### 開発モード

フロントエンドのホットリロード:

```bash
cd frontend
npm run watch
```

バックエンドは開発環境（FLASK_ENV=development）でGunicornのリロード機能が有効になり、コード変更時に自動的に再起動されます。

### 本番環境での起動

本番環境では、以下の環境変数を設定してください:

```bash
# 本番環境用の環境変数を設定
FLASK_ENV=production \
FLASK_DEBUG=0 \
LOG_LEVEL=INFO \
SECRET_KEY=<強固な秘密鍵を生成> \
docker-compose up -d
```

強固な秘密鍵の生成例:

```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

## ディレクトリ構造

```
todokanban-web/
├── docker-compose.yml      # Docker Compose設定
├── .env                    # 環境変数
├── frontend/               # フロントエンドソース
│   ├── src/
│   │   ├── main.ts        # メイン画面エントリー
│   │   ├── admin.ts       # 管理画面エントリー
│   │   ├── components/    # UIコンポーネント
│   │   ├── utils/         # ユーティリティ
│   │   └── styles/        # スタイル
│   ├── package.json
│   ├── webpack.config.js
│   └── tsconfig.json
├── todokanban-files/       # Flaskアプリケーション
│   ├── Dockerfile
│   ├── app/               # Flaskアプリ
│   ├── static/            # 静的ファイル（ビルド出力先）
│   ├── templates/         # Jinjaテンプレート
│   └── tests/             # テスト
├── db/                     # SQLiteデータベース
├── logs/                   # ログファイル
└── docs/                   # ドキュメント
```

## テスト

### バックエンドテスト

```bash
docker compose exec backend pytest
```

テスト数: 330テスト

### フロントエンドテスト

```bash
cd frontend
npm test
```

テスト数: 183テスト

### E2Eテスト

手動テスト手順は `docs/TechnicalNotes/01_E2Eテスト手順書.md` を参照してください。

## 本番環境

### 起動

1. 環境変数を設定

```bash
cp .env.example .env
# .envを編集し、SECRET_KEYに強固な秘密鍵を設定
```

2. Docker Composeで起動

```bash
docker compose up -d
```

データベースは起動時に自動で初期化されます。DBファイルが存在しない場合、テーブル・インデックス・トリガー・ビュー・デフォルト管理者ユーザーが自動作成されます。

### パフォーマンスチューニング

Gunicornワーカー数は環境変数`GUNICORN_WORKERS`で調整できます。

推奨値: `(CPU数 × 2) + 1`

```bash
# 4コアCPUの場合
GUNICORN_WORKERS=9 docker compose up -d

# メモリ使用量の確認
docker stats todokanban
```

各ワーカーは約50-100MBのメモリを使用します。サーバーのリソースに応じて調整してください。

### ログ

ログは`logs/`ディレクトリに出力されます。すべてのログファイルは自動的にローテーションされます。

- `app.log`: アプリケーションログ
- `gunicorn-access.log`: Gunicornアクセスログ
- `gunicorn-error.log`: Gunicornエラーログ

ログローテーション設定:
- ファイルサイズ: 最大10MB
- 保持世代数: 5世代
- エンコーディング: UTF-8

```bash
# ログの確認
docker compose exec todokanban tail -f /app/logs/app.log
docker compose exec todokanban tail -f /app/logs/gunicorn-access.log
docker compose exec todokanban tail -f /app/logs/gunicorn-error.log
```

## 環境変数

| 変数名 | 説明 | デフォルト値 |
|--------|------|--------------|
| TZ | タイムゾーン | Asia/Tokyo |
| FLASK_ENV | Flask環境（development/production） | development |
| FLASK_DEBUG | デバッグモード（0/1） | 1 |
| APP_ROOT | アプリケーションのルートパス | todokanban |
| PORT | 公開ポート | 8080 |
| GUNICORN_WORKERS | Gunicornワーカー数 | CPU数×2+1 |
| SECRET_KEY | セッション暗号化キー | （開発用デフォルト） |
| DATABASE_PATH | データベースパス | /app/db/todokanban.db |
| LOG_DIR | ログディレクトリ | /app/logs |
| LOG_LEVEL | ログレベル | DEBUG |

## 日本時間対応

このアプリケーションは日本時間（JST, UTC+9）で動作するように設定されています。

- Dockerコンテナのタイムゾーンは `Asia/Tokyo` に設定
- フロントエンドは日付文字列をローカルタイムゾーンとして解釈
- 詳細は `docs/TechnicalNotes/02_日本時間対応.md` を参照
