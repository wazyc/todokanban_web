"""
管理者APIルート

管理者によるユーザー管理機能を提供する。
"""

import sqlite3
from flask import Blueprint, request, current_app

from app.database.connection import DatabaseConnection
from app.repositories.user_repository import UserRepository
from app.utils.decorators import admin_required
from app.utils.responses import success_response
from app.utils.exceptions import ValidationError, NotFoundError, ConflictError


def create_admin_blueprint(app_root: str) -> Blueprint:
    """
    管理者APIのBlueprintを作成

    Args:
        app_root: アプリケーションのルートパス

    Returns:
        Blueprint: 管理者APIのBlueprint
    """
    bp = Blueprint('admin', __name__, url_prefix=f'/{app_root}/api/admin')

    def get_db() -> DatabaseConnection:
        """データベース接続を取得"""
        db_path = current_app.config.get('DATABASE_PATH')
        return DatabaseConnection(db_path)

    def get_user_repository() -> UserRepository:
        """ユーザーリポジトリを取得"""
        db = get_db()
        return UserRepository(db)

    def convert_user_to_api_format(user: dict) -> dict:
        """
        ユーザー情報をAPI形式に変換

        Args:
            user: データベースから取得したユーザー情報

        Returns:
            dict: キャメルケース形式のユーザー情報
        """
        return {
            'userId': user['user_id'],
            'loginId': user['login_id'],
            'displayName': user['display_name'],
            'role': user['role'],
            'lastAccessAt': user.get('last_access_at'),
            'createdAt': user['created_at'],
            'updatedAt': user['updated_at']
        }

    @bp.route('/users', methods=['GET'])
    @admin_required
    def get_users():
        """
        ユーザー一覧を取得

        管理者のみアクセス可能。
        全ユーザーの情報を取得する。password_hashは含まれない。

        Returns:
            JSON: ユーザー一覧
                {
                    "success": true,
                    "data": {
                        "users": [
                            {
                                "userId": 1,
                                "loginId": "admin",
                                "displayName": "管理者",
                                "role": "admin",
                                "createdAt": "2026-01-01 00:00:00",
                                "updatedAt": "2026-01-01 00:00:00"
                            },
                            ...
                        ]
                    }
                }
        """
        repo = get_user_repository()
        users = repo.get_all_users()

        return success_response({
            'users': [convert_user_to_api_format(u) for u in users]
        })

    @bp.route('/users', methods=['POST'])
    @admin_required
    def create_user():
        """
        新規ユーザーを作成

        管理者のみアクセス可能。
        一般ユーザー（role='user'）のみ作成可能。

        RequestBody:
            {
                "loginId": "user1",
                "displayName": "ユーザー1",
                "password": "password123"
            }

        Returns:
            JSON: 作成されたユーザー情報（ステータスコード201）

        Raises:
            ValidationError: 必須項目が不足している場合
            ConflictError: loginIdが重複している場合
        """
        data = request.get_json() or {}

        # バリデーション
        login_id = data.get('loginId', '').strip()
        display_name = data.get('displayName', '').strip()
        password = data.get('password', '')

        if not login_id:
            raise ValidationError('loginIdは必須です')
        if not display_name:
            raise ValidationError('displayNameは必須です')
        if not password:
            raise ValidationError('passwordは必須です')

        repo = get_user_repository()

        try:
            user_id = repo.create_user(
                login_id=login_id,
                display_name=display_name,
                password=password,
                role='user'  # 一般ユーザーのみ作成可能
            )
        except sqlite3.IntegrityError:
            raise ConflictError('このログインIDは既に使用されています')

        current_app.logger.info(
            f"ユーザー作成: user_id={user_id}, login_id={login_id}"
        )

        return success_response({
            'userId': user_id,
            'loginId': login_id,
            'displayName': display_name,
            'role': 'user'
        }), 201

    @bp.route('/users/<int:user_id>/password', methods=['PUT'])
    @admin_required
    def update_password(user_id: int):
        """
        ユーザーのパスワードを変更

        管理者のみアクセス可能。

        Args:
            user_id: 対象ユーザーのID

        RequestBody:
            {
                "password": "newpassword123"
            }

        Returns:
            JSON: 成功メッセージ

        Raises:
            ValidationError: passwordが不足している場合
            NotFoundError: ユーザーが存在しない場合
        """
        data = request.get_json() or {}
        new_password = data.get('password', '')

        if not new_password:
            raise ValidationError('passwordは必須です')

        repo = get_user_repository()

        # ユーザーが存在するか確認
        user = repo.find_by_id(user_id)
        if not user:
            raise NotFoundError('ユーザーが見つかりません')

        # パスワード更新
        repo.update_password(user_id, new_password)

        current_app.logger.info(
            f"パスワード変更: user_id={user_id}, login_id={user['login_id']}"
        )

        return success_response({
            'message': 'パスワードを変更しました'
        })

    @bp.route('/users/<int:user_id>', methods=['DELETE'])
    @admin_required
    def delete_user(user_id: int):
        """
        ユーザーを削除

        管理者のみアクセス可能。
        管理者ユーザーは削除不可。

        Args:
            user_id: 削除するユーザーのID

        Returns:
            JSON: 成功メッセージ

        Raises:
            ValidationError: 管理者ユーザーを削除しようとした場合
            NotFoundError: ユーザーが存在しない場合
        """
        repo = get_user_repository()

        # ユーザーが存在するか確認
        user = repo.find_by_id(user_id)
        if not user:
            raise NotFoundError('ユーザーが見つかりません')

        # 管理者ユーザーは削除不可
        if user['role'] == 'admin':
            raise ValidationError('管理者ユーザーは削除できません')

        # ユーザー削除
        repo.delete(user_id)

        current_app.logger.info(
            f"ユーザー削除: user_id={user_id}, login_id={user['login_id']}"
        )

        return success_response({
            'message': 'ユーザーを削除しました'
        })

    return bp
