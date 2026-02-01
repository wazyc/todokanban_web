"""
システム設定APIルート

システム設定機能を提供する。
"""

from flask import Blueprint, session, current_app

from app.database.connection import DatabaseConnection
from app.utils.decorators import login_required
from app.utils.responses import success_response


def create_system_blueprint(app_root: str) -> Blueprint:
    """
    システム設定APIのBlueprintを作成

    Args:
        app_root: アプリケーションのルートパス

    Returns:
        Blueprint: システム設定APIのBlueprint
    """
    bp = Blueprint('system', __name__, url_prefix=f'/{app_root}/api')

    def get_db() -> DatabaseConnection:
        """データベース接続を取得"""
        db_path = current_app.config.get('DATABASE_PATH')
        return DatabaseConnection(db_path)

    def get_current_user_id() -> int:
        """現在のユーザーIDを取得"""
        return session.get('user_id')

    @bp.route('/system/reset', methods=['POST'])
    @login_required
    def reset_data():
        """
        ログイン中ユーザーのデータを初期化

        以下のデータを削除する:
        - タスク
        - タスクグループ
        - 担当者マスタ
        - タスクセット

        注意:
            ユーザーアカウント自体は削除しない。
            他のユーザーのデータには影響しない。

        Returns:
            JSON: 削除されたデータの件数
        """
        user_id = get_current_user_id()
        db = get_db()

        deleted_counts = {
            'deletedTasks': 0,
            'deletedGroups': 0,
            'deletedAssignees': 0,
            'deletedTaskSets': 0
        }

        with db.get_connection() as conn:
            # タスクを削除
            cursor = conn.execute(
                "DELETE FROM tasks WHERE user_id = ?",
                (user_id,)
            )
            deleted_counts['deletedTasks'] = cursor.rowcount

            # タスクグループを削除
            cursor = conn.execute(
                "DELETE FROM task_groups WHERE user_id = ?",
                (user_id,)
            )
            deleted_counts['deletedGroups'] = cursor.rowcount

            # 担当者マスタを削除
            cursor = conn.execute(
                "DELETE FROM assignee_master WHERE user_id = ?",
                (user_id,)
            )
            deleted_counts['deletedAssignees'] = cursor.rowcount

            # タスクセットを削除（明細はCASCADEで自動削除）
            cursor = conn.execute(
                "DELETE FROM task_sets WHERE user_id = ?",
                (user_id,)
            )
            deleted_counts['deletedTaskSets'] = cursor.rowcount

        current_app.logger.info(
            f"データ初期化実行: user_id={user_id}, "
            f"tasks={deleted_counts['deletedTasks']}, "
            f"groups={deleted_counts['deletedGroups']}, "
            f"assignees={deleted_counts['deletedAssignees']}, "
            f"task_sets={deleted_counts['deletedTaskSets']}"
        )

        return success_response({
            'message': 'データを初期化しました',
            **deleted_counts
        })

    return bp
