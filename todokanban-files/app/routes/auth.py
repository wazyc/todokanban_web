"""
認証APIルート

ログイン/ログアウトとセッション管理を提供する。
"""

from flask import Blueprint, request, session, jsonify, current_app

from app.database.connection import DatabaseConnection
from app.repositories.user_repository import UserRepository


def create_auth_blueprint(app_root: str) -> Blueprint:
    """
    認証用Blueprintを作成

    Args:
        app_root: アプリケーションルートパス

    Returns:
        Blueprint: 認証用Blueprint
    """
    auth_bp = Blueprint('auth', __name__, url_prefix=f'/{app_root}/api/auth')

    @auth_bp.route('/login', methods=['POST'])
    def login():
        """
        ログインエンドポイント

        認証成功後、セッションを永続クッキー化（PERMANENT_SESSION_LIFETIME の有効期限で保存）。
        ブラウザを閉じても再アクセス時にログイン状態が維持される。

        Request Body:
            login_id (str): ログインID
            password (str): パスワード

        Returns:
            JSON: 認証結果とユーザー情報

        Status Codes:
            200: ログイン成功
            400: バリデーションエラー
            401: 認証失敗
        """
        data = request.get_json()

        # バリデーション
        if not data:
            return jsonify({
                'success': False,
                'error': {
                    'code': 'VALIDATION_ERROR',
                    'message': 'リクエストボディが必要です'
                }
            }), 400

        login_id = data.get('login_id')
        password = data.get('password')

        if not login_id:
            return jsonify({
                'success': False,
                'error': {
                    'code': 'VALIDATION_ERROR',
                    'message': 'ログインIDは必須です'
                }
            }), 400

        if not password:
            return jsonify({
                'success': False,
                'error': {
                    'code': 'VALIDATION_ERROR',
                    'message': 'パスワードは必須です'
                }
            }), 400

        # データベース接続を取得
        db_path = current_app.config.get('DATABASE_PATH')
        db = DatabaseConnection(db_path)
        user_repo = UserRepository(db)

        # 認証
        user = user_repo.authenticate(login_id, password)

        if user is None:
            current_app.logger.warning(f'ログイン失敗: {login_id}')
            return jsonify({
                'success': False,
                'error': {
                    'code': 'INVALID_CREDENTIALS',
                    'message': 'ログインIDまたはパスワードが正しくありません'
                }
            }), 401

        # セッションにユーザー情報を保存
        session['user_id'] = user['user_id']
        session['login_id'] = user['login_id']
        session['display_name'] = user['display_name']
        session['role'] = user['role']
        session.permanent = True

        current_app.logger.info(f'ログイン成功: {login_id}')

        return jsonify({
            'success': True,
            'data': user
        })

    @auth_bp.route('/logout', methods=['POST'])
    def logout():
        """
        ログアウトエンドポイント

        Returns:
            JSON: ログアウト結果

        Status Codes:
            200: ログアウト成功
        """
        login_id = session.get('login_id', 'unknown')

        # セッションをクリア
        session.clear()

        current_app.logger.info(f'ログアウト: {login_id}')

        return jsonify({
            'success': True,
            'data': {
                'message': 'ログアウトしました'
            }
        })

    @auth_bp.route('/session', methods=['GET'])
    def get_session():
        """
        セッション情報取得エンドポイント

        Returns:
            JSON: 認証状態とユーザー情報

        Status Codes:
            200: 常に成功
        """
        if 'user_id' not in session:
            return jsonify({
                'success': True,
                'data': {
                    'authenticated': False,
                    'user': None
                }
            })

        return jsonify({
            'success': True,
            'data': {
                'authenticated': True,
                'user': {
                    'user_id': session.get('user_id'),
                    'login_id': session.get('login_id'),
                    'display_name': session.get('display_name'),
                    'role': session.get('role')
                }
            }
        })

    return auth_bp
