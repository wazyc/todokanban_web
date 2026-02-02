"""
ページ表示ルートのテスト

ログイン画面、メイン画面へのアクセスをテストする。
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


class TestLoginPage:
    """ログイン画面のテスト"""

    def test_login_page_is_accessible(self, client):
        """ログイン画面にアクセスできる"""
        response = client.get('/todokanban/login')

        assert response.status_code == 200
        assert b'TODO Kanban' in response.data
        assert b'login_id' in response.data

    def test_login_page_redirects_admin_to_admin_page(self, client):
        """ログイン済み管理者は管理者画面にリダイレクトされる"""
        with client.session_transaction() as sess:
            sess['user_id'] = 1
            sess['login_id'] = 'admin'
            sess['role'] = 'admin'

        response = client.get('/todokanban/login')

        assert response.status_code == 302
        assert '/todokanban/admin' in response.location

    def test_login_page_redirects_user_to_main_page(self, client):
        """ログイン済み一般ユーザーはメイン画面にリダイレクトされる"""
        with client.session_transaction() as sess:
            sess['user_id'] = 2
            sess['login_id'] = 'testuser'
            sess['role'] = 'user'

        response = client.get('/todokanban/login')

        assert response.status_code == 302
        assert '/todokanban/' in response.location
        assert '/todokanban/admin' not in response.location


class TestMainPage:
    """メイン画面のテスト"""

    def test_main_page_redirects_when_not_authenticated(self, client):
        """未認証の場合はログイン画面にリダイレクトされる"""
        response = client.get('/todokanban/')

        assert response.status_code == 302
        assert '/todokanban/login' in response.location

    def test_main_page_accessible_when_authenticated_as_user(self, client):
        """一般ユーザーはメイン画面にアクセスできる"""
        with client.session_transaction() as sess:
            sess['user_id'] = 2
            sess['login_id'] = 'testuser'
            sess['display_name'] = 'テストユーザー'
            sess['role'] = 'user'

        response = client.get('/todokanban/')

        assert response.status_code == 200

    def test_main_page_redirects_admin_to_admin_page(self, client):
        """管理者は管理者画面にリダイレクトされる"""
        with client.session_transaction() as sess:
            sess['user_id'] = 1
            sess['login_id'] = 'admin'
            sess['display_name'] = '管理者'
            sess['role'] = 'admin'

        response = client.get('/todokanban/')

        assert response.status_code == 302
        assert '/todokanban/admin' in response.location


class TestAdminPage:
    """管理者画面のテスト"""

    def test_admin_page_redirects_when_not_authenticated(self, client):
        """未認証の場合はログイン画面にリダイレクトされる"""
        response = client.get('/todokanban/admin')

        assert response.status_code == 302
        assert '/todokanban/login' in response.location

    def test_admin_page_accessible_when_authenticated_as_admin(self, client):
        """管理者は管理者画面にアクセスできる"""
        with client.session_transaction() as sess:
            sess['user_id'] = 1
            sess['login_id'] = 'admin'
            sess['display_name'] = '管理者'
            sess['role'] = 'admin'

        response = client.get('/todokanban/admin')

        assert response.status_code == 200
        assert 'ユーザー管理'.encode('utf-8') in response.data

    def test_admin_page_redirects_user_to_main_page(self, client):
        """一般ユーザーはメイン画面にリダイレクトされる"""
        with client.session_transaction() as sess:
            sess['user_id'] = 2
            sess['login_id'] = 'testuser'
            sess['display_name'] = 'テストユーザー'
            sess['role'] = 'user'

        response = client.get('/todokanban/admin')

        assert response.status_code == 302
        assert '/todokanban/' in response.location
        assert '/todokanban/admin' not in response.location


class TestLoginFlow:
    """ログインフローのテスト"""

    def test_admin_login_flow(self, client):
        """管理者のログインフローが動作する"""
        # 1. 未認証で管理者画面にアクセス -> ログイン画面へリダイレクト
        response = client.get('/todokanban/admin', follow_redirects=False)
        assert response.status_code == 302
        assert '/todokanban/login' in response.location

        # 2. ログイン画面にアクセス
        response = client.get('/todokanban/login')
        assert response.status_code == 200

        # 3. 管理者でログイン
        response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })
        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['role'] == 'admin'

        # 4. 管理者画面にアクセス -> 成功
        response = client.get('/todokanban/admin')
        assert response.status_code == 200

        # 5. メイン画面にアクセス -> 管理者画面にリダイレクト
        response = client.get('/todokanban/', follow_redirects=False)
        assert response.status_code == 302
        assert '/todokanban/admin' in response.location

        # 6. ログアウト
        response = client.post('/todokanban/api/auth/logout')
        assert response.status_code == 200

        # 7. 管理者画面にアクセス -> ログイン画面へリダイレクト
        response = client.get('/todokanban/admin', follow_redirects=False)
        assert response.status_code == 302
        assert '/todokanban/login' in response.location


class TestLastAccessTracking:
    """最終利用日時記録のテスト"""

    def test_last_access_updated_when_user_accesses_main_page(self, app, client):
        """一般ユーザーがメイン画面にアクセスすると最終利用日時が更新される"""
        from app.repositories.user_repository import UserRepository
        from app.database.connection import DatabaseConnection

        # 一般ユーザーを作成
        db = DatabaseConnection(app.config['DATABASE_PATH'])
        user_repo = UserRepository(db)
        user_id = user_repo.create_user(
            login_id='testuser',
            display_name='テストユーザー',
            password='password',
            role='user'
        )

        # 最終利用日時は初期状態でNullであることを確認
        user = user_repo.find_by_id(user_id)
        assert user['last_access_at'] is None

        # ログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'testuser',
            'password': 'password'
        })

        # メイン画面にアクセス
        response = client.get('/todokanban/')
        assert response.status_code == 200

        # 最終利用日時が更新されていることを確認
        user = user_repo.find_by_id(user_id)
        assert user['last_access_at'] is not None

    def test_last_access_not_updated_for_admin(self, client):
        """管理者はメイン画面にアクセスしないため最終利用日時は更新されない"""
        from app.database.connection import DatabaseConnection
        from app.repositories.user_repository import UserRepository
        import os

        # 管理者でログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        # メイン画面にアクセス -> 管理者画面にリダイレクト
        response = client.get('/todokanban/', follow_redirects=False)
        assert response.status_code == 302
        assert '/todokanban/admin' in response.location

        # 管理者の最終利用日時はNullのまま
        with client.application.app_context():
            db_path = client.application.config['DATABASE_PATH']
            db = DatabaseConnection(db_path)
            user_repo = UserRepository(db)
            admin = user_repo.find_by_login_id('admin')
            assert admin['last_access_at'] is None

    def test_last_access_updates_on_each_main_page_access(self, app, client):
        """メイン画面にアクセスするたびに最終利用日時が更新される"""
        import time
        from app.repositories.user_repository import UserRepository
        from app.database.connection import DatabaseConnection

        # 一般ユーザーを作成
        db = DatabaseConnection(app.config['DATABASE_PATH'])
        user_repo = UserRepository(db)
        user_id = user_repo.create_user(
            login_id='multiuser',
            display_name='複数回アクセステスト',
            password='password',
            role='user'
        )

        # ログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'multiuser',
            'password': 'password'
        })

        # 1回目のアクセス
        client.get('/todokanban/')
        user1 = user_repo.find_by_id(user_id)
        first_access = user1['last_access_at']

        # 少し待つ
        time.sleep(1)

        # 2回目のアクセス
        client.get('/todokanban/')
        user2 = user_repo.find_by_id(user_id)
        second_access = user2['last_access_at']

        # 2回目の方が新しい日時になっている
        assert second_access > first_access
