"""
プロフィールAPIルート

ログイン中ユーザーの自分自身のプロフィール情報を管理する。
"""

from flask import Blueprint, request, session, current_app

from app.database.connection import DatabaseConnection
from app.repositories.user_repository import UserRepository
from app.utils.decorators import login_required
from app.utils.responses import success_response
from app.utils.exceptions import ValidationError


def create_profile_blueprint(app_root: str) -> Blueprint:
    """
    プロフィールAPIのBlueprintを作成

    Args:
        app_root: アプリケーションのルートパス

    Returns:
        Blueprint: プロフィールAPIのBlueprint
    """
    bp = Blueprint('profile', __name__, url_prefix=f'/{app_root}/api/profile')

    def get_db() -> DatabaseConnection:
        """データベース接続を取得"""
        db_path = current_app.config.get('DATABASE_PATH')
        return DatabaseConnection(db_path)

    def get_user_repository() -> UserRepository:
        """ユーザーリポジトリを取得"""
        db = get_db()
        return UserRepository(db)

    @bp.route('', methods=['PUT'])
    @login_required
    def update_profile():
        """
        表示名を更新

        ログイン中のユーザー自身の表示名を更新する。

        RequestBody:
            {
                "displayName": "新しい表示名"
            }

        Returns:
            JSON: 更新された表示名

        Raises:
            ValidationError: displayNameが空の場合
        """
        data = request.get_json() or {}
        display_name = data.get('displayName', '').strip()

        if not display_name:
            raise ValidationError('表示名は必須です')

        user_id = session.get('user_id')
        repo = get_user_repository()

        # 表示名を更新
        repo.update_display_name(user_id, display_name)

        # セッションの表示名も更新
        session['display_name'] = display_name

        current_app.logger.info(
            f"表示名変更: user_id={user_id}, display_name={display_name}"
        )

        return success_response({
            'displayName': display_name
        })

    @bp.route('/password', methods=['PUT'])
    @login_required
    def update_password():
        """
        パスワードを更新

        ログイン中のユーザー自身のパスワードを更新する。
        現在のパスワードの確認を必須とする。

        RequestBody:
            {
                "currentPassword": "現在のパスワード",
                "newPassword": "新しいパスワード"
            }

        Returns:
            JSON: 成功メッセージ

        Raises:
            ValidationError: currentPasswordまたはnewPasswordが空の場合
            ValidationError: 現在のパスワードが正しくない場合
        """
        data = request.get_json() or {}
        current_password = data.get('currentPassword', '')
        new_password = data.get('newPassword', '')

        if not current_password:
            raise ValidationError('現在のパスワードは必須です')
        if not new_password:
            raise ValidationError('新しいパスワードは必須です')

        user_id = session.get('user_id')
        login_id = session.get('login_id')
        repo = get_user_repository()

        # 現在のパスワードを検証
        user = repo.authenticate(login_id, current_password)
        if user is None:
            raise ValidationError('現在のパスワードが正しくありません')

        # パスワードを更新
        repo.update_password(user_id, new_password)

        current_app.logger.info(
            f"パスワード変更: user_id={user_id}, login_id={login_id}"
        )

        return success_response({
            'message': 'パスワードを変更しました'
        })

    return bp
