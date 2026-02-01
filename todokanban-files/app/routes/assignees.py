"""
担当者マスタAPIルート

担当者マスタのCRUD操作を提供する。
"""

import sqlite3
from flask import Blueprint, request, session, current_app

from app.database.connection import DatabaseConnection
from app.repositories.assignee_repository import AssigneeRepository
from app.utils.decorators import login_required
from app.utils.responses import success_response, error_response


def create_assignees_blueprint(app_root: str) -> Blueprint:
    """
    担当者マスタAPIのBlueprintを作成

    Args:
        app_root: アプリケーションのルートパス

    Returns:
        Blueprint: 担当者マスタAPIのBlueprint
    """
    bp = Blueprint('assignees', __name__, url_prefix=f'/{app_root}/api')

    def get_db() -> DatabaseConnection:
        """データベース接続を取得"""
        db_path = current_app.config.get('DATABASE_PATH')
        return DatabaseConnection(db_path)

    def get_assignee_repository() -> AssigneeRepository:
        """担当者マスタリポジトリを取得"""
        return AssigneeRepository(get_db())

    def get_current_user_id() -> int:
        """現在のユーザーIDを取得"""
        return session.get('user_id')

    def format_assignee(assignee: dict) -> dict:
        """担当者をレスポンス形式に変換"""
        return {
            'assigneeId': assignee['assignee_id'],
            'assigneeName': assignee['assignee_name'],
            'createdAt': assignee['created_at']
        }

    @bp.route('/assignees', methods=['GET'])
    @login_required
    def get_assignees():
        """
        担当者一覧を取得

        Returns:
            JSON: 担当者一覧
        """
        user_id = get_current_user_id()
        repo = get_assignee_repository()

        assignees = repo.find_by_user_id(user_id)
        formatted_assignees = [format_assignee(a) for a in assignees]

        return success_response({'assignees': formatted_assignees})

    @bp.route('/assignees', methods=['POST'])
    @login_required
    def create_assignee():
        """
        担当者を作成

        RequestBody:
            assigneeName: 担当者名

        Returns:
            JSON: 作成された担当者ID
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

        assignee_name = data.get('assigneeName')

        if not assignee_name or not assignee_name.strip():
            return error_response(
                'VALIDATION_ERROR',
                '担当者名が必要です',
                status_code=400
            )

        assignee_name = assignee_name.strip()

        repo = get_assignee_repository()

        # 重複チェック
        if repo.exists_by_name(user_id, assignee_name):
            return error_response(
                'CONFLICT',
                'この担当者名は既に登録されています',
                status_code=409
            )

        try:
            assignee_id = repo.create(user_id, assignee_name)
            return success_response({'assigneeId': assignee_id}, status_code=201)
        except sqlite3.IntegrityError:
            return error_response(
                'CONFLICT',
                'この担当者名は既に登録されています',
                status_code=409
            )

    @bp.route('/assignees/<int:assignee_id>', methods=['PUT'])
    @login_required
    def update_assignee(assignee_id: int):
        """
        担当者を更新

        Args:
            assignee_id: 担当者ID

        RequestBody:
            assigneeName: 担当者名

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

        assignee_name = data.get('assigneeName')

        if not assignee_name or not assignee_name.strip():
            return error_response(
                'VALIDATION_ERROR',
                '担当者名が必要です',
                status_code=400
            )

        assignee_name = assignee_name.strip()

        repo = get_assignee_repository()

        # 存在確認
        existing = repo.find_by_id_and_user(assignee_id, user_id)
        if existing is None:
            return error_response(
                'NOT_FOUND',
                '担当者が見つかりません',
                status_code=404
            )

        try:
            repo.update(assignee_id, user_id, assignee_name)
            return success_response({'message': '担当者を更新しました'})
        except sqlite3.IntegrityError:
            return error_response(
                'CONFLICT',
                'この担当者名は既に登録されています',
                status_code=409
            )

    @bp.route('/assignees/<int:assignee_id>', methods=['DELETE'])
    @login_required
    def delete_assignee(assignee_id: int):
        """
        担当者を削除

        Args:
            assignee_id: 担当者ID

        Returns:
            JSON: 成功レスポンス
        """
        user_id = get_current_user_id()
        repo = get_assignee_repository()

        # 存在確認
        existing = repo.find_by_id_and_user(assignee_id, user_id)
        if existing is None:
            return error_response(
                'NOT_FOUND',
                '担当者が見つかりません',
                status_code=404
            )

        repo.delete_by_id_and_user(assignee_id, user_id)

        return success_response({'message': '担当者を削除しました'})

    return bp
