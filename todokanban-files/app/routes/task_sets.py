"""
タスクセットAPIルート

タスクセットのCRUD操作とタスク一括作成機能を提供する。
"""

from datetime import datetime
from flask import Blueprint, request, session, current_app

from app.database.connection import DatabaseConnection
from app.repositories.task_set_repository import TaskSetRepository
from app.repositories.task_group_repository import TaskGroupRepository
from app.repositories.task_repository import TaskRepository
from app.utils.decorators import login_required
from app.utils.responses import success_response, error_response
from app.utils.business_days import add_business_days


def create_task_sets_blueprint(app_root: str) -> Blueprint:
    """
    タスクセットAPIのBlueprintを作成

    Args:
        app_root: アプリケーションのルートパス

    Returns:
        Blueprint: タスクセットAPIのBlueprint
    """
    bp = Blueprint('task_sets', __name__, url_prefix=f'/{app_root}/api')

    def get_db() -> DatabaseConnection:
        """データベース接続を取得"""
        db_path = current_app.config.get('DATABASE_PATH')
        return DatabaseConnection(db_path)

    def get_task_set_repository() -> TaskSetRepository:
        """タスクセットリポジトリを取得"""
        return TaskSetRepository(get_db())

    def get_task_group_repository() -> TaskGroupRepository:
        """タスクグループリポジトリを取得"""
        return TaskGroupRepository(get_db())

    def get_task_repository() -> TaskRepository:
        """タスクリポジトリを取得"""
        return TaskRepository(get_db())

    def get_current_user_id() -> int:
        """現在のユーザーIDを取得"""
        return session.get('user_id')

    def format_task_set(task_set: dict) -> dict:
        """タスクセットをレスポンス形式に変換（明細なし）"""
        return {
            'taskSetId': task_set['task_set_id'],
            'taskSetName': task_set['task_set_name'],
            'description': task_set['description'],
            'createdAt': task_set['created_at'],
            'updatedAt': task_set['updated_at']
        }

    def format_task_set_with_items(task_set: dict) -> dict:
        """タスクセットをレスポンス形式に変換（明細あり）"""
        result = format_task_set(task_set)
        result['items'] = [
            {
                'itemId': item['task_set_item_id'],
                'itemOrder': item['item_order'],
                'taskName': item['task_name'],
                'description': item['description'],
                'daysOffset': item['days_offset'],
                'color': item['color']
            }
            for item in task_set.get('items', [])
        ]
        return result

    def convert_items_to_db_format(items: list) -> list:
        """リクエストの明細をDB形式に変換"""
        return [
            {
                'task_name': item['taskName'],
                'description': item.get('description'),
                'days_offset': item.get('daysOffset', 0),
                'color': item.get('color', '#5B9BD5')
            }
            for item in items
        ]

    @bp.route('/task-sets', methods=['GET'])
    @login_required
    def get_task_sets():
        """
        タスクセット一覧を取得

        Returns:
            JSON: タスクセット一覧（明細なし）
        """
        user_id = get_current_user_id()
        repo = get_task_set_repository()

        task_sets = repo.find_by_user_id(user_id)
        formatted = [format_task_set(ts) for ts in task_sets]

        return success_response({'taskSets': formatted})

    @bp.route('/task-sets/<int:task_set_id>', methods=['GET'])
    @login_required
    def get_task_set(task_set_id: int):
        """
        タスクセットを取得（明細付き）

        Args:
            task_set_id: タスクセットID

        Returns:
            JSON: タスクセット情報
        """
        user_id = get_current_user_id()
        repo = get_task_set_repository()

        task_set = repo.find_by_id_with_items(task_set_id, user_id)
        if task_set is None:
            return error_response(
                'NOT_FOUND',
                'タスクセットが見つかりません',
                status_code=404
            )

        return success_response({'taskSet': format_task_set_with_items(task_set)})

    @bp.route('/task-sets', methods=['POST'])
    @login_required
    def create_task_set():
        """
        タスクセットを作成

        RequestBody:
            taskSetName: タスクセット名
            description: 説明（任意）
            items: 明細リスト

        Returns:
            JSON: 作成されたタスクセットID
        """
        user_id = get_current_user_id()
        data = request.get_json()

        # バリデーション
        if data is None:
            return error_response(
                'VALIDATION_ERROR',
                'リクエストボディが必要です',
                status_code=400
            )

        task_set_name = data.get('taskSetName')
        if not task_set_name or not task_set_name.strip():
            return error_response(
                'VALIDATION_ERROR',
                'タスクセット名が必要です',
                status_code=400
            )

        items = data.get('items', [])
        for i, item in enumerate(items):
            if not item.get('taskName') or not item.get('taskName').strip():
                return error_response(
                    'VALIDATION_ERROR',
                    f'明細{i + 1}のタスク名が必要です',
                    status_code=400
                )

        repo = get_task_set_repository()

        db_items = convert_items_to_db_format(items)
        task_set_id = repo.create(
            user_id=user_id,
            task_set_name=task_set_name.strip(),
            description=data.get('description'),
            items=db_items
        )

        return success_response({'taskSetId': task_set_id}, status_code=201)

    @bp.route('/task-sets/<int:task_set_id>', methods=['PUT'])
    @login_required
    def update_task_set(task_set_id: int):
        """
        タスクセットを更新

        Args:
            task_set_id: タスクセットID

        RequestBody:
            taskSetName: タスクセット名
            description: 説明（任意）
            items: 明細リスト

        Returns:
            JSON: 成功レスポンス
        """
        user_id = get_current_user_id()
        data = request.get_json()

        if data is None:
            return error_response(
                'VALIDATION_ERROR',
                'リクエストボディが必要です',
                status_code=400
            )

        task_set_name = data.get('taskSetName')
        if not task_set_name or not task_set_name.strip():
            return error_response(
                'VALIDATION_ERROR',
                'タスクセット名が必要です',
                status_code=400
            )

        items = data.get('items', [])
        for i, item in enumerate(items):
            if not item.get('taskName') or not item.get('taskName').strip():
                return error_response(
                    'VALIDATION_ERROR',
                    f'明細{i + 1}のタスク名が必要です',
                    status_code=400
                )

        repo = get_task_set_repository()

        db_items = convert_items_to_db_format(items)
        result = repo.update(
            task_set_id=task_set_id,
            user_id=user_id,
            task_set_name=task_set_name.strip(),
            description=data.get('description'),
            items=db_items
        )

        if not result:
            return error_response(
                'NOT_FOUND',
                'タスクセットが見つかりません',
                status_code=404
            )

        return success_response({'message': 'タスクセットを更新しました'})

    @bp.route('/task-sets/<int:task_set_id>', methods=['DELETE'])
    @login_required
    def delete_task_set(task_set_id: int):
        """
        タスクセットを削除

        Args:
            task_set_id: タスクセットID

        Returns:
            JSON: 成功レスポンス
        """
        user_id = get_current_user_id()
        repo = get_task_set_repository()

        result = repo.delete_by_id_and_user(task_set_id, user_id)
        if not result:
            return error_response(
                'NOT_FOUND',
                'タスクセットが見つかりません',
                status_code=404
            )

        return success_response({'message': 'タスクセットを削除しました'})

    @bp.route('/task-sets/<int:task_set_id>/apply', methods=['POST'])
    @login_required
    def apply_task_set(task_set_id: int):
        """
        タスクセットを適用してタスクを一括作成

        Args:
            task_set_id: タスクセットID

        RequestBody:
            baseDate: 基準日（YYYY-MM-DD）
            groupName: グループ名（任意、未指定時はタスクセット名）

        Returns:
            JSON: 作成されたグループIDとタスク数
        """
        user_id = get_current_user_id()
        data = request.get_json()

        if data is None:
            return error_response(
                'VALIDATION_ERROR',
                'リクエストボディが必要です',
                status_code=400
            )

        base_date_str = data.get('baseDate')
        if not base_date_str:
            return error_response(
                'VALIDATION_ERROR',
                '基準日が必要です',
                status_code=400
            )

        # 日付をパース
        try:
            base_date = datetime.strptime(base_date_str, '%Y-%m-%d')
        except ValueError:
            return error_response(
                'VALIDATION_ERROR',
                '基準日の形式が不正です（YYYY-MM-DD）',
                status_code=400
            )

        # タスクセットを取得
        task_set_repo = get_task_set_repository()
        task_set = task_set_repo.find_by_id_with_items(task_set_id, user_id)
        if task_set is None:
            return error_response(
                'NOT_FOUND',
                'タスクセットが見つかりません',
                status_code=404
            )

        # グループ名を決定
        group_name = data.get('groupName')
        if not group_name:
            group_name = task_set['task_set_name']

        # グループを作成
        group_repo = get_task_group_repository()
        group_id = group_repo.create_group(user_id, group_name)

        # タスクを作成
        task_repo = get_task_repository()
        items = task_set.get('items', [])

        tasks = []
        for item in items:
            # 営業日計算
            work_date = add_business_days(base_date, item['days_offset'])
            work_date_str = work_date.strftime('%Y-%m-%d')

            tasks.append({
                'task_name': item['task_name'],
                'work_date': work_date_str,
                'description': item.get('description'),
                'assignee': None,
                'color': item.get('color', '#5B9BD5')
            })

        if tasks:
            task_repo.batch_create_tasks(user_id, group_id, tasks)

        return success_response({
            'groupId': group_id,
            'createdTaskCount': len(tasks)
        }, status_code=201)

    return bp
