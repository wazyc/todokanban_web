"""
ページ表示ルート

HTML画面の表示を提供する。
"""

from flask import Blueprint, render_template, redirect, url_for, session, current_app
from app.database.connection import DatabaseConnection
from app.repositories.user_repository import UserRepository


def create_pages_blueprint(app_root: str) -> Blueprint:
    """
    ページ表示用Blueprintを作成

    Args:
        app_root: アプリケーションルートパス

    Returns:
        Blueprint: ページ表示用Blueprint
    """
    pages_bp = Blueprint('pages', __name__, url_prefix=f'/{app_root}')

    @pages_bp.route('/login')
    def login_page():
        """
        ログイン画面

        既にログイン済みの場合は適切な画面にリダイレクトする。
        - 管理者: 管理者画面
        - 一般ユーザー: メイン画面

        Returns:
            HTML: ログイン画面
        """
        # 既にログイン済みの場合は適切な画面にリダイレクト
        if 'user_id' in session:
            role = session.get('role', 'user')
            if role == 'admin':
                return redirect(f'/{app_root}/admin')
            else:
                return redirect(f'/{app_root}/')

        return render_template('login.html', app_root=app_root)

    @pages_bp.route('/')
    def main_page():
        """
        メイン画面

        未ログインの場合はログイン画面にリダイレクトする。
        管理者は管理者画面にリダイレクトする。

        Returns:
            HTML: メイン画面またはリダイレクト
        """
        # 未ログインの場合はログイン画面にリダイレクト
        if 'user_id' not in session:
            return redirect(f'/{app_root}/login')

        # 管理者は管理者画面にリダイレクト
        if session.get('role') == 'admin':
            return redirect(f'/{app_root}/admin')

        # 最終利用日時を更新
        db_path = current_app.config.get('DATABASE_PATH')
        db = DatabaseConnection(db_path)
        user_repo = UserRepository(db)
        user_repo.update_last_access(session['user_id'])

        return render_template('main.html', app_root=app_root)

    @pages_bp.route('/admin')
    def admin_page():
        """
        管理者画面

        未ログインの場合はログイン画面にリダイレクトする。
        一般ユーザーはメイン画面にリダイレクトする。

        Returns:
            HTML: 管理者画面またはリダイレクト
        """
        # 未ログインの場合はログイン画面にリダイレクト
        if 'user_id' not in session:
            return redirect(f'/{app_root}/login')

        # 一般ユーザーはメイン画面にリダイレクト
        if session.get('role') != 'admin':
            return redirect(f'/{app_root}/')

        return render_template('admin.html', app_root=app_root)

    return pages_bp
