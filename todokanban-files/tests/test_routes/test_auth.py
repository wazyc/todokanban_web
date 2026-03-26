"""
認証APIのテスト

/api/auth/* エンドポイントの機能をテストする。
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

    # データベースを初期化（デフォルト管理者ユーザー作成）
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


class TestLoginEndpoint:
    """POST /auth/login のテスト"""

    def test_login_with_valid_credentials(self, client):
        """正しい認証情報でログインできる"""
        response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['login_id'] == 'admin'
        assert data['data']['display_name'] == '管理者'
        assert data['data']['role'] == 'admin'
        # password_hashは含まれない
        assert 'password_hash' not in data['data']

    def test_login_with_invalid_password(self, client):
        """間違ったパスワードでログイン失敗"""
        response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'wrongpassword'
        })

        assert response.status_code == 401
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'INVALID_CREDENTIALS'

    def test_login_with_non_existing_user(self, client):
        """存在しないユーザーでログイン失敗"""
        response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'nonexistent',
            'password': 'password'
        })

        assert response.status_code == 401
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'INVALID_CREDENTIALS'

    def test_login_without_login_id(self, client):
        """login_idなしでログイン失敗"""
        response = client.post('/todokanban/api/auth/login', json={
            'password': 'admin'
        })

        assert response.status_code == 400
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'VALIDATION_ERROR'

    def test_login_without_password(self, client):
        """パスワードなしでログイン失敗"""
        response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin'
        })

        assert response.status_code == 400
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'VALIDATION_ERROR'

    def test_login_creates_session(self, client):
        """ログイン後にセッションが作成される"""
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        # セッション確認エンドポイントにアクセス
        response = client.get('/todokanban/api/auth/session')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['authenticated'] is True
        assert data['data']['user']['login_id'] == 'admin'

    def test_login_sets_persistent_cookie(self, client):
        """ログイン後に永続クッキー（Max-Age または Expires 付き）が発行される"""
        response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        assert response.status_code == 200
        
        # Set-Cookie ヘッダーを取得
        set_cookie_headers = response.headers.getlist('Set-Cookie')
        assert len(set_cookie_headers) > 0, 'Set-Cookie ヘッダーが存在しない'
        
        # いずれかの Set-Cookie に Max-Age または Expires が含まれることを確認
        has_expiry = any(
            'Max-Age=' in header or 'Expires=' in header
            for header in set_cookie_headers
        )
        assert has_expiry, 'Set-Cookie に Max-Age または Expires が含まれていない（セッションクッキーのまま）'


class TestLogoutEndpoint:
    """POST /auth/logout のテスト"""

    def test_logout_successfully(self, client):
        """正常にログアウトできる"""
        # まずログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        # ログアウト
        response = client.post('/todokanban/api/auth/logout')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True

    def test_session_cleared_after_logout(self, client):
        """ログアウト後にセッションがクリアされる"""
        # まずログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        # ログアウト
        client.post('/todokanban/api/auth/logout')

        # セッション確認
        response = client.get('/todokanban/api/auth/session')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['authenticated'] is False

    def test_logout_when_not_logged_in(self, client):
        """未ログイン状態でもログアウトは成功する"""
        response = client.post('/todokanban/api/auth/logout')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True


class TestSessionEndpoint:
    """GET /auth/session のテスト"""

    def test_session_when_not_authenticated(self, client):
        """未認証時はauthenticated=falseを返す"""
        response = client.get('/todokanban/api/auth/session')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['authenticated'] is False
        assert data['data']['user'] is None

    def test_session_when_authenticated(self, client):
        """認証済み時はユーザー情報を返す"""
        # ログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        # セッション確認
        response = client.get('/todokanban/api/auth/session')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['authenticated'] is True
        assert data['data']['user']['login_id'] == 'admin'
        assert data['data']['user']['display_name'] == '管理者'
        assert data['data']['user']['role'] == 'admin'
        # password_hashは含まれない
        assert 'password_hash' not in data['data']['user']


class TestSessionPersistence:
    """セッション永続化のテスト"""

    def test_session_persists_across_requests(self, client):
        """セッションが複数リクエストで維持される"""
        # ログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        # 複数回セッション確認
        for _ in range(3):
            response = client.get('/todokanban/api/auth/session')
            data = response.get_json()
            assert data['data']['authenticated'] is True
            assert data['data']['user']['login_id'] == 'admin'
