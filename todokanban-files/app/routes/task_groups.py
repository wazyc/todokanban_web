"""
タスクグループAPIルート

タスクグループのCRUD操作を提供する。
"""

from flask import Blueprint, request, session, current_app

from app.database.connection import DatabaseConnection
from app.repositories.task_group_repository import TaskGroupRepository
from app.utils.decorators import login_required
from app.utils.responses import success_response, error_response


def create_task_groups_blueprint(app_root: str) -> Blueprint:
    """
    タスクグループAPIのBlueprintを作成

    Args:
        app_root: アプリケーションのルートパス

    Returns:
        Blueprint: タスクグループAPIのBlueprint
    """
    bp = Blueprint('task_groups', __name__, url_prefix=f'/{app_root}/api')

    def get_repository() -> TaskGroupRepository:
        """リポジトリインスタンスを取得"""
        db_path = current_app.config.get('DATABASE_PATH')
        db = DatabaseConnection(db_path)
        return TaskGroupRepository(db)

    def get_current_user_id() -> int:
        """現在のユーザーIDを取得"""
        return session.get('user_id')

    @bp.route('/task-groups', methods=['GET'])
    @login_required
    def get_task_groups():
        """
        タスクグループ一覧を取得

        クエリパラメータ:
            includeCompleted: 完了済みグループを含めるか（デフォルト: true）

        Returns:
            JSON: グループ一覧（ステータス情報付き）
        """
        user_id = get_current_user_id()
        include_completed = request.args.get('includeCompleted', 'true') == 'true'

        repo = get_repository()
        groups = repo.find_by_user_id_with_status(
            user_id=user_id,
            include_completed=include_completed
        )

        # レスポンス用にキー名をキャメルケースに変換
        formatted_groups = []
        for group in groups:
            formatted_groups.append({
                'groupId': group['group_id'],
                'groupName': group['group_name'],
                'totalTasks': group['total_tasks'],
                'completedTasks': group['completed_tasks'],
                'groupStatus': group['group_status'],
                'nextWorkDate': group['next_work_date']
            })

        return success_response({'groups': formatted_groups})

    @bp.route('/task-groups/<int:group_id>', methods=['PUT'])
    @login_required
    def update_task_group(group_id: int):
        """
        タスクグループを更新

        Args:
            group_id: グループID

        RequestBody:
            groupName: グループ名

        Returns:
            JSON: 成功レスポンス
        """
        user_id = get_current_user_id()
        data = request.get_json()

        # バリデーション
        if data is None or 'groupName' not in data:
            return error_response(
                'VALIDATION_ERROR',
                'グループ名が必要です',
                status_code=400
            )

        group_name = data['groupName']

        repo = get_repository()

        # グループの存在と所有権を確認
        existing = repo.find_by_id_and_user(group_id, user_id)
        if existing is None:
            return error_response(
                'NOT_FOUND',
                'グループが見つかりません',
                status_code=404
            )

        # 更新
        repo.update_group_name(group_id, user_id, group_name)

        return success_response({'message': 'グループを更新しました'})

    @bp.route('/task-groups/<int:group_id>', methods=['DELETE'])
    @login_required
    def delete_task_group(group_id: int):
        """
        タスクグループを削除

        紐づくタスクもカスケード削除される。

        Args:
            group_id: グループID

        Returns:
            JSON: 成功レスポンス
        """
        user_id = get_current_user_id()
        repo = get_repository()

        # グループの存在と所有権を確認
        existing = repo.find_by_id_and_user(group_id, user_id)
        if existing is None:
            return error_response(
                'NOT_FOUND',
                'グループが見つかりません',
                status_code=404
            )

        # 削除
        repo.delete_group(group_id, user_id)

        return success_response({'message': 'グループを削除しました'})

    return bp
