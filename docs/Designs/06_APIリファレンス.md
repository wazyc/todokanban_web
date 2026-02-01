# API リファレンス

## 概要

TODO Kanban WebのREST API仕様です。

ベースURL: `/{APP_ROOT}/api`（デフォルト: `/todokanban/api`）

## 認証

セッションベースの認証を使用します。ログイン後、Cookieでセッションが管理されます。

### 認証API

#### POST /auth/login

ログイン認証を行います。

リクエスト:

```json
{
  "login_id": "string",
  "password": "string"
}
```

レスポンス（成功）:

```json
{
  "success": true,
  "data": {
    "user_id": 1,
    "login_id": "admin",
    "display_name": "管理者",
    "role": "admin",
    "created_at": "2026-02-01 00:00:00",
    "updated_at": "2026-02-01 00:00:00"
  }
}
```

レスポンス（失敗）:

```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "ログインIDまたはパスワードが正しくありません"
  }
}
```

#### POST /auth/logout

ログアウトします。

レスポンス:

```json
{
  "success": true,
  "data": null
}
```

#### GET /auth/session

現在のセッション情報を取得します。

レスポンス:

```json
{
  "success": true,
  "data": {
    "user_id": 1,
    "login_id": "admin",
    "display_name": "管理者",
    "role": "admin"
  }
}
```

## タスクAPI

### GET /tasks

タスク一覧を取得します。

クエリパラメータ:

| パラメータ | 型 | 説明 |
|-----------|------|------|
| status | string | フィルタ: pending, completed, all（デフォルト: all） |
| startDate | string | 開始日（YYYY-MM-DD） |
| endDate | string | 終了日（YYYY-MM-DD） |
| groupId | integer | グループIDでフィルタ |

レスポンス:

```json
{
  "success": true,
  "data": [
    {
      "taskId": 1,
      "groupId": 1,
      "taskName": "タスク名",
      "description": "説明",
      "workDate": "2026-02-01",
      "assignee": "担当者名",
      "status": "pending",
      "color": "#3498db",
      "createdAt": "2026-02-01 00:00:00",
      "updatedAt": "2026-02-01 00:00:00"
    }
  ]
}
```

### GET /tasks/{taskId}

タスク詳細を取得します。

### POST /tasks

タスクを作成します。

リクエスト:

```json
{
  "groupId": 1,
  "taskName": "タスク名",
  "description": "説明",
  "workDate": "2026-02-01",
  "assignee": "担当者名",
  "color": "#3498db"
}
```

### PUT /tasks/{taskId}

タスクを更新します。status更新で完了/未完了を切り替え。

リクエスト:

```json
{
  "taskName": "更新後のタスク名",
  "description": "更新後の説明",
  "status": "completed",
  "completedDate": "2026-02-01"
}
```

注意:
- `completedDate`は任意項目で、完了日を手動で設定する場合に指定します
- `status`を`completed`に変更する際、`completedDate`を指定しない場合は現在日付が自動設定されます
- `status`を`pending`に変更すると、`completedDate`は自動的にクリアされます

### DELETE /tasks/{taskId}

タスクを削除します。

### POST /tasks/batch

タスクを一括作成します（グループ新規作成含む）。

リクエスト:

```json
{
  "groupName": "新規グループ",
  "tasks": [
    {
      "taskName": "タスク1",
      "description": "タスク1の説明",
      "workDate": "2026-02-01",
      "color": "#3498db"
    }
  ]
}
```

## タスクグループAPI

### GET /task-groups

タスクグループ一覧を取得します（ステータス情報付き）。

レスポンス:

```json
{
  "success": true,
  "data": [
    {
      "groupId": 1,
      "groupName": "グループ名",
      "totalTasks": 5,
      "completedTasks": 2,
      "createdAt": "2026-02-01 00:00:00",
      "updatedAt": "2026-02-01 00:00:00"
    }
  ]
}
```

### PUT /task-groups/{groupId}

グループ名を更新します。

リクエスト:

```json
{
  "groupName": "新しいグループ名"
}
```

### DELETE /task-groups/{groupId}

グループを削除します（関連タスクも削除）。

## 担当者マスタAPI

### GET /assignees

担当者一覧を取得します。

### POST /assignees

担当者を追加します。

リクエスト:

```json
{
  "assigneeName": "担当者名"
}
```

### PUT /assignees/{assigneeId}

担当者名を更新します。

### DELETE /assignees/{assigneeId}

担当者を削除します。

## タスクセットAPI

### GET /task-sets

タスクセット一覧を取得します。

### GET /task-sets/{taskSetId}

タスクセット詳細を取得します（アイテム含む）。

レスポンス:

```json
{
  "success": true,
  "data": {
    "taskSetId": 1,
    "setName": "定例タスク",
    "description": "説明",
    "items": [
      {
        "itemId": 1,
        "taskName": "タスク名",
        "description": "説明",
        "daysOffset": 0,
        "color": "#3498db",
        "itemOrder": 1
      }
    ]
  }
}
```

### POST /task-sets

タスクセットを作成します。

リクエスト:

```json
{
  "setName": "タスクセット名",
  "description": "説明",
  "items": [
    {
      "taskName": "タスク名",
      "description": "説明",
      "daysOffset": 0,
      "color": "#3498db"
    }
  ]
}
```

### PUT /task-sets/{taskSetId}

タスクセットを更新します。

### DELETE /task-sets/{taskSetId}

タスクセットを削除します。

### POST /task-sets/{taskSetId}/apply

タスクセットからタスクを一括作成します。

リクエスト:

```json
{
  "baseDate": "2026-02-01",
  "groupName": "グループ名"
}
```

レスポンス:

```json
{
  "success": true,
  "data": {
    "groupId": 1,
    "tasksCreated": 5
  }
}
```

## システムAPI

### POST /system/reset

ログイン中ユーザーのデータを初期化します。

レスポンス:

```json
{
  "success": true,
  "data": {
    "message": "データを初期化しました"
  }
}
```

## 管理者API

認証必須（role: admin）

### GET /admin/users

ユーザー一覧を取得します。

### POST /admin/users

ユーザーを作成します。

リクエスト:

```json
{
  "loginId": "newuser",
  "displayName": "新規ユーザー",
  "password": "password123"
}
```

### PUT /admin/users/{userId}/password

ユーザーのパスワードを変更します。

リクエスト:

```json
{
  "newPassword": "newpassword123"
}
```

### DELETE /admin/users/{userId}

ユーザーを削除します（管理者ユーザーは削除不可）。

## エラーレスポンス

全APIで共通のエラーレスポンス形式を使用します。

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "エラーメッセージ"
  }
}
```

### エラーコード一覧

| コード | HTTPステータス | 説明 |
|-------|---------------|------|
| VALIDATION_ERROR | 400 | 入力値が不正 |
| UNAUTHORIZED | 401 | 未認証 |
| FORBIDDEN | 403 | 権限不足 |
| NOT_FOUND | 404 | リソースが見つからない |
| CONFLICT | 409 | 競合（重複など） |
| INTERNAL_ERROR | 500 | サーバー内部エラー |
