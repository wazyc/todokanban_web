# 完了日編集機能の実装

## 概要

タスク編集ダイアログで完了日をダブルクリックして編集できる機能と、通常モードの状態列に完了日を表示する機能を実装しました。

## 実装日

2026-02-01

## 実装内容

### 1. フロントエンド

#### タスク編集ダイアログ（TaskEditDialog.ts）

完了日の編集機能を追加しました。

実装内容:
- 完了日表示要素（`completedDateSpan`）をダブルクリックで編集モードに切り替え
- 日付入力フィールド（`completedDateInput`）で完了日を変更可能
- フォーカスを外すと表示モードに戻る
- Enterキーで確定
- 保存ボタンクリック時に編集された完了日をAPIに送信

関連ファイル:
- `frontend/src/components/TaskEditDialog.ts`
- `frontend/src/styles/components.scss`

#### 通常モード（NormalMode.ts）

状態列の表示を拡張しました。

実装内容:
- 完了状態の場合、「完了 yyyy-mm-dd」形式で完了日も表示
- 未実施の場合は従来通り「未実施」と表示

関連ファイル:
- `frontend/src/components/NormalMode.ts`

### 2. バックエンド

#### タスクAPI（tasks.py）

タスク更新APIで完了日の手動設定に対応しました。

実装内容:
- `PUT /tasks/{taskId}`のリクエストボディに`completedDate`パラメータを追加
- 完了状態への変更時、`completedDate`が指定されていればそれを使用
- 既に完了状態の場合、`completedDate`のみを更新

関連ファイル:
- `todokanban-files/app/routes/tasks.py`

#### タスクリポジトリ（task_repository.py）

完了日の更新メソッドを追加しました。

実装内容:
- `update_completed_date`メソッドを追加
- 完了状態のタスクのみ完了日を更新可能
- データ分離のため`user_id`も条件に含める

関連ファイル:
- `todokanban-files/app/repositories/task_repository.py`

### 3. テスト

#### リポジトリテスト

`update_completed_date`メソッドのテストを追加しました。

テストケース:
- 完了日を更新できる
- 未完了タスクの完了日は更新できない

関連ファイル:
- `todokanban-files/tests/test_repositories/test_task_repository.py`

#### APIテスト

完了日の手動設定テストを追加しました。

テストケース:
- 完了に変更し、完了日を手動で指定できる

関連ファイル:
- `todokanban-files/tests/test_routes/test_tasks.py`

### 4. ドキュメント

以下のドキュメントを更新しました。

- `docs/requirements/01_機能要件.md`
  - タスク編集機能に完了日の編集を追加
  - 通常モードの状態列表示を更新
  - タスク編集ダイアログの操作説明を更新

- `docs/Designs/04_画面設計書.md`
  - タスク編集ダイアログの表示要素と操作を更新
  - 通常モードの表示要素を更新
  - バリデーションルールを更新

- `docs/Designs/06_APIリファレンス.md`
  - `PUT /tasks/{taskId}`のリクエストボディに`completedDate`を追加
  - 完了日の動作説明を追加

## API仕様

### PUT /tasks/{taskId}

タスクを更新します。

リクエストボディ:

```json
{
  "taskName": "更新後のタスク名",
  "description": "更新後の説明",
  "status": "completed",
  "completedDate": "2026-02-01"
}
```

パラメータ:
- `completedDate` (任意): 完了日（YYYY-MM-DD形式）
  - `status`を`completed`に変更する際、指定しない場合は現在日付が自動設定されます
  - 既に完了状態の場合、`completedDate`のみを更新できます
  - `status`を`pending`に変更すると、`completedDate`は自動的にクリアされます

## 使用方法

### フロントエンド

1. タスク編集ダイアログを開く
2. 完了状態のタスクの場合、完了日が表示される
3. 完了日をダブルクリックすると、日付入力フィールドに切り替わる
4. 日付を選択または入力する
5. フォーカスを外すか、Enterキーを押すと表示モードに戻る
6. 保存ボタンをクリックして変更を保存

### 通常モード

- 完了状態のタスクの状態列に「完了 yyyy-mm-dd」形式で表示される
- 未実施のタスクは従来通り「未実施」と表示される

## 注意事項

- 完了日の編集は完了状態のタスクのみ可能です
- 未完了状態に戻すと、完了日は自動的にクリアされます
- 完了日は手動で設定しない場合、完了状態に変更した日付が自動設定されます

## 関連ドキュメント

- [機能要件](../requirements/01_機能要件.md)
- [画面設計書](../Designs/04_画面設計書.md)
- [APIリファレンス](../Designs/06_APIリファレンス.md)
