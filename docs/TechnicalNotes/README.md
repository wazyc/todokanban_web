# 技術メモディレクトリ

## 概要

TODO Kanban Webプロジェクトの技術的なメモ、テスト手順などを格納するディレクトリです。

## ドキュメント一覧

| ファイル | 内容 |
|---------|------|
| [01_E2Eテスト手順書.md](01_E2Eテスト手順書.md) | E2Eテストの手順、起動方法、テストシナリオ |

## テスト実行方法

### バックエンドテスト

```bash
# Dockerコンテナ内で実行（330テスト）
docker compose exec backend pytest

# カバレッジレポート付き
docker compose exec backend pytest --cov=app --cov-report=html
```

### フロントエンドテスト

```bash
# frontendディレクトリで実行（183テスト）
cd frontend
npm test

# カバレッジレポート付き
npm test -- --coverage
```

### E2Eテスト（手動）

[01_E2Eテスト手順書.md](01_E2Eテスト手順書.md) を参照してください。

## 関連ドキュメント

| ファイル | 説明 |
|---------|------|
| [../Designs/README.md](../Designs/README.md) | 設計書一覧 |
| [../overview.md](../overview.md) | プロジェクト概要 |
