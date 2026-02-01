"""
認証デコレーター

ルートに対する認証・認可を提供する。
"""

from functools import wraps
from typing import Any, Callable, Dict, Optional

from flask import session, jsonify


def get_current_user() -> Optional[Dict[str, Any]]:
    """
    現在のセッションからユーザー情報を取得

    Returns:
        ユーザー情報の辞書、未認証の場合はNone
    """
    if 'user_id' not in session:
        return None

    return {
        'user_id': session.get('user_id'),
        'login_id': session.get('login_id'),
        'display_name': session.get('display_name'),
        'role': session.get('role')
    }


def login_required(f: Callable) -> Callable:
    """
    ログイン必須デコレーター

    認証されていない場合は401エラーを返す。

    使用例:
        @app.route('/api/tasks')
        @login_required
        def get_tasks():
            return jsonify({'tasks': []})
    """
    @wraps(f)
    def decorated_function(*args: Any, **kwargs: Any) -> Any:
        if 'user_id' not in session:
            return jsonify({
                'success': False,
                'error': {
                    'code': 'UNAUTHORIZED',
                    'message': 'ログインが必要です'
                }
            }), 401

        return f(*args, **kwargs)

    return decorated_function


def admin_required(f: Callable) -> Callable:
    """
    管理者権限必須デコレーター

    管理者でない場合は403エラーを返す。
    未認証の場合は401エラーを返す。

    使用例:
        @app.route('/api/admin/users')
        @admin_required
        def get_users():
            return jsonify({'users': []})
    """
    @wraps(f)
    def decorated_function(*args: Any, **kwargs: Any) -> Any:
        if 'user_id' not in session:
            return jsonify({
                'success': False,
                'error': {
                    'code': 'UNAUTHORIZED',
                    'message': 'ログインが必要です'
                }
            }), 401

        if session.get('role') != 'admin':
            return jsonify({
                'success': False,
                'error': {
                    'code': 'FORBIDDEN',
                    'message': '管理者権限が必要です'
                }
            }), 403

        return f(*args, **kwargs)

    return decorated_function
