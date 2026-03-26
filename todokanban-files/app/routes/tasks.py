"""
タスクAPIルート

タスクのCRUD操作を提供する。
"""

from flask import Blueprint, request, session, current_app

from app.database.connection import DatabaseConnection
from app.repositories.task_repository import TaskRepository
from app.repositories.task_group_repository import TaskGroupRepository
from app.utils.decorators import login_required
from app.utils.responses import success_response, error_response


def create_tasks_blueprint(app_root: str) -> Blueprint:
    """
    タスクAPIのBlueprintを作成

    Args:
        app_root: アプリケーションのルートパス

    Returns:
        Blueprint: タスクAPIのBlueprint
    """
    bp = Blueprint('tasks', __name__, url_prefix=f'/{app_root}/api')

    def get_db() -> DatabaseConnection:
        """データベース接続を取得"""
        db_path = current_app.config.get('DATABASE_PATH')
        return DatabaseConnection(db_path)

    def get_task_repository() -> TaskRepository:
        """タスクリポジトリを取得"""
        return TaskRepository(get_db())

    def get_task_group_repository() -> TaskGroupRepository:
        """タスクグループリポジトリを取得"""
        return TaskGroupRepository(get_db())

    def get_current_user_id() -> int:
        """現在のユーザーIDを取得"""
        return session.get('user_id')

    def format_task(task: dict) -> dict:
        """タスクをレスポンス形式に変換"""
        return {
            'taskId': task['task_id'],
            'groupId': task['group_id'],
            'taskName': task['task_name'],
            'description': task['description'],
            'workDate': task['work_date'],
            'assignee': task['assignee'],
            'status': task['status'],
            'completedDate': task['completed_date'],
            'color': task['color']
        }

    @bp.route('/tasks', methods=['GET'])
    @login_required
    def get_tasks():
        """
        タスク一覧を取得

        クエリパラメータ:
            status: ステータスフィルタ（pending/completed/all）
            from: 開始日（YYYY-MM-DD）
            to: 終了日（YYYY-MM-DD）

        Returns:
            JSON: タスク一覧
        """
        user_id = get_current_user_id()
        status = request.args.get('status')
        from_date = request.args.get('from')
        to_date = request.args.get('to')

        # 'all'は全件取得なのでNoneに変換
        if status == 'all':
            status = None

        repo = get_task_repository()
        tasks = repo.find_by_user_id(
            user_id=user_id,
            status=status,
            from_date=from_date,
            to_date=to_date
        )

        formatted_tasks = [format_task(task) for task in tasks]

        return success_response({'tasks': formatted_tasks})

    @bp.route('/tasks/<int:task_id>', methods=['GET'])
    @login_required
    def get_task(task_id: int):
        """
        タスクを取得

        Args:
            task_id: タスクID

        Returns:
            JSON: タスク情報
        """
        user_id = get_current_user_id()
        repo = get_task_repository()

        task = repo.find_by_id_and_user(task_id, user_id)
        if task is None:
            return error_response(
                'NOT_FOUND',
                'タスクが見つかりません',
                status_code=404
            )

        return success_response({'task': format_task(task)})

    @bp.route('/tasks', methods=['POST'])
    @login_required
    def create_task():
        """
        タスクを作成

        RequestBody:
            groupId: グループID
            taskName: タスク名
            workDate: 作業日
            description: 説明（任意）
            assignee: 担当者（任意）
            color: 色（任意）

        Returns:
            JSON: 作成されたタスクID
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

        group_id = data.get('groupId')
        task_name = data.get('taskName')
        work_date = data.get('workDate')

        if not group_id:
            return error_response(
                'VALIDATION_ERROR',
                'グループIDが必要です',
                status_code=400
            )

        if not task_name:
            return error_response(
                'VALIDATION_ERROR',
                'タスク名が必要です',
                status_code=400
            )

        if not work_date:
            return error_response(
                'VALIDATION_ERROR',
                '作業日が必要です',
                status_code=400
            )

        # グループの存在と所有権を確認
        group_repo = get_task_group_repository()
        group = group_repo.find_by_id_and_user(group_id, user_id)
        if group is None:
            return error_response(
                'NOT_FOUND',
                'グループが見つかりません',
                status_code=404
            )

        repo = get_task_repository()
        task_id = repo.create_task(
            user_id=user_id,
            group_id=group_id,
            task_name=task_name,
            work_date=work_date,
            description=data.get('description'),
            assignee=data.get('assignee'),
            color=data.get('color')
        )

        # 作成されたタスクを取得して返す
        task = repo.find_by_id_and_user(task_id, user_id)
        return success_response({'task': format_task(task)}, status_code=201)

    @bp.route('/tasks/<int:task_id>', methods=['PUT'])
    @login_required
    def update_task(task_id: int):
        """
        タスクを更新

        Args:
            task_id: タスクID

        RequestBody:
            taskName: タスク名
            workDate: 作業日
            description: 説明（任意）
            assignee: 担当者（任意）
            color: 色（任意）
            status: ステータス（任意）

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

        task_name = data.get('taskName')
        work_date = data.get('workDate')

        if not task_name:
            return error_response(
                'VALIDATION_ERROR',
                'タスク名が必要です',
                status_code=400
            )

        if not work_date:
            return error_response(
                'VALIDATION_ERROR',
                '作業日が必要です',
                status_code=400
            )

        repo = get_task_repository()

        # タスクの存在と所有権を確認
        existing = repo.find_by_id_and_user(task_id, user_id)
        if existing is None:
            return error_response(
                'NOT_FOUND',
                'タスクが見つかりません',
                status_code=404
            )

        # タスクの基本情報を更新
        repo.update_task(
            task_id=task_id,
            user_id=user_id,
            task_name=task_name,
            work_date=work_date,
            description=data.get('description'),
            assignee=data.get('assignee'),
            color=data.get('color')
        )

        # ステータスの更新
        new_status = data.get('status')
        completed_date = data.get('completedDate')
        
        if new_status:
            if new_status == 'completed' and existing['status'] != 'completed':
                # 完了日が指定されている場合はそれを使用、なければ自動設定
                if completed_date:
                    repo.complete_task(task_id, user_id, completed_date)
                else:
                    repo.complete_task(task_id, user_id)
            elif new_status == 'pending' and existing['status'] != 'pending':
                repo.uncomplete_task(task_id, user_id)
            elif new_status == 'completed' and existing['status'] == 'completed':
                # 既に完了状態の場合、完了日のみを更新
                if completed_date:
                    repo.update_completed_date(task_id, user_id, completed_date)

        return success_response({'message': 'タスクを更新しました'})

    @bp.route('/tasks/<int:task_id>', methods=['DELETE'])
    @login_required
    def delete_task(task_id: int):
        """
        タスクを削除

        Args:
            task_id: タスクID

        Returns:
            JSON: 成功レスポンス
        """
        user_id = get_current_user_id()
        repo = get_task_repository()

        # タスクの存在と所有権を確認
        existing = repo.find_by_id_and_user(task_id, user_id)
        if existing is None:
            return error_response(
                'NOT_FOUND',
                'タスクが見つかりません',
                status_code=404
            )

        repo.delete_task(task_id, user_id)

        return success_response({'message': 'タスクを削除しました'})

    @bp.route('/tasks/batch', methods=['POST'])
    @login_required
    def batch_create_tasks():
        """
        タスクを一括作成

        新規グループを作成し、複数タスクを一度に登録する。

        RequestBody:
            groupName: グループ名
            tasks: タスクデータのリスト
                - taskName: タスク名
                - workDate: 作業日
                - description: 説明（任意）
                - assignee: 担当者（任意）
                - color: 色（任意）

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

        group_name = data.get('groupName')
        tasks_data = data.get('tasks', [])

        # バリデーション
        if not tasks_data:
            return error_response(
                'VALIDATION_ERROR',
                'タスクが必要です',
                status_code=400
            )

        for i, task in enumerate(tasks_data):
            if not task.get('taskName'):
                return error_response(
                    'VALIDATION_ERROR',
                    f'タスク{i + 1}のタスク名が必要です',
                    status_code=400
                )
            if not task.get('workDate'):
                return error_response(
                    'VALIDATION_ERROR',
                    f'タスク{i + 1}の作業日が必要です',
                    status_code=400
                )

        # グループを作成
        group_repo = get_task_group_repository()
        group_id = group_repo.create_group(user_id, group_name)

        # タスクを作成
        task_repo = get_task_repository()
        formatted_tasks = []
        for task in tasks_data:
            formatted_tasks.append({
                'task_name': task['taskName'],
                'work_date': task['workDate'],
                'description': task.get('description'),
                'assignee': task.get('assignee'),
                'color': task.get('color')
            })

        task_ids = task_repo.batch_create_tasks(
            user_id=user_id,
            group_id=group_id,
            tasks=formatted_tasks
        )

        return success_response({
            'groupId': group_id,
            'createdTaskCount': len(task_ids)
        }, status_code=201)

    @bp.route('/tasks/reorder', methods=['PUT'])
    @login_required
    def reorder_tasks():
        """
        タスクの並び順を更新

        リクエストボディ:
            {
                "workDate": "2026-02-03",
                "tasks": [
                    {"taskId": 15, "order": 0},
                    {"taskId": 23, "order": 1},
                    {"taskId": 42, "order": 2}
                ]
            }

        Returns:
            JSON: 成功メッセージ
        """
        user_id = get_current_user_id()
        data = request.get_json()

        work_date = data.get('workDate')
        tasks_data = data.get('tasks', [])

        if not work_date:
            return error_response('INVALID_REQUEST', '作業日が指定されていません', status_code=400)

        if not tasks_data:
            return error_response('INVALID_REQUEST', 'タスク情報が指定されていません', status_code=400)

        try:
            repo = get_task_repository()
            repo.reorder_tasks_in_date(user_id, work_date, tasks_data)
            return success_response({'message': 'タスクの並び順を更新しました'})
        except Exception as e:
            current_app.logger.error(f'タスク並び順更新エラー: {e}')
            return error_response('SERVER_ERROR', 'タスクの並び順更新に失敗しました', status_code=500)

    return bp
