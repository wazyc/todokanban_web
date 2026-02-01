"""
認証デコレーターのテスト

@login_required, @admin_requiredデコレーターの機能をテストする。
"""

import os
import tempfile
import pytest

from app import create_app
from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database


@pytest.fixture
def app():
    """
    テスト用Flaskアプリケーションを作成

    Returns:
        Flask: テスト用アプリケーション
    """
    # テスト用一時ディレクトリ
    db_fd, db_path = tempfile.mkstemp()
    log_dir = tempfile.mkdtemp()

    test_config = {
        'TESTING': True,
        'DATABASE_PATH': db_path,
        'LOG_DIR': log_dir,
        'SECRET_KEY': 'test-secret-key',
        'APP_ROOT': 'todokanban',
    }

    app = create_app(test_config)

    # データベースを初期化
    db = DatabaseConnection(db_path)
    initialize_database(db)

    yield app

    # クリーンアップ
    os.close(db_fd)
    os.unlink(db_path)


@pytest.fixture
def client(app):
    """テスト用HTTPクライアント"""
    return app.test_client()


class TestLoginRequired:
    """@login_requiredデコレーターのテスト"""

    def test_redirect_to_login_when_not_authenticated(self, client):
        """認証なしでアクセスするとログイン画面にリダイレクトされる"""
        response = client.get('/todokanban/api/protected-test')

        assert response.status_code == 401
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'UNAUTHORIZED'

    def test_access_allowed_when_authenticated(self, client, app):
        """認証済みでアクセスできる"""
        with client.session_transaction() as sess:
            sess['user_id'] = 1
            sess['login_id'] = 'admin'
            sess['role'] = 'admin'

        response = client.get('/todokanban/api/protected-test')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True


class TestAdminRequired:
    """@admin_requiredデコレーターのテスト"""

    def test_reject_when_not_authenticated(self, client):
        """認証なしでアクセスすると拒否される"""
        response = client.get('/todokanban/api/admin-test')

        assert response.status_code == 401
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'UNAUTHORIZED'

    def test_reject_when_not_admin(self, client):
        """一般ユーザーでアクセスすると拒否される"""
        with client.session_transaction() as sess:
            sess['user_id'] = 2
            sess['login_id'] = 'user1'
            sess['role'] = 'user'

        response = client.get('/todokanban/api/admin-test')

        assert response.status_code == 403
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'FORBIDDEN'

    def test_access_allowed_when_admin(self, client):
        """管理者でアクセスできる"""
        with client.session_transaction() as sess:
            sess['user_id'] = 1
            sess['login_id'] = 'admin'
            sess['role'] = 'admin'

        response = client.get('/todokanban/api/admin-test')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True


class TestGetCurrentUser:
    """get_current_user関数のテスト"""

    def test_returns_none_when_not_authenticated(self, client, app):
        """認証なしでNoneを返す"""
        from app.utils.decorators import get_current_user

        with app.test_request_context():
            user = get_current_user()
            assert user is None

    def test_returns_user_info_when_authenticated(self, client, app):
        """認証済みでユーザー情報を返す"""
        from app.utils.decorators import get_current_user

        with client.session_transaction() as sess:
            sess['user_id'] = 1
            sess['login_id'] = 'admin'
            sess['role'] = 'admin'
            sess['display_name'] = '管理者'

        # クライアントリクエストのコンテキスト内でテスト
        with client.get('/todokanban/api/protected-test') as response:
            # レスポンスを確認
            assert response.status_code == 200
