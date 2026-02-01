"""
管理者APIのテスト

/admin/* エンドポイントの機能をテストする。
"""

import os
import tempfile
import pytest

from app import create_app
from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.user_repository import UserRepository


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


@pytest.fixture
def admin_client(client):
    """管理者としてログイン済みのクライアント"""
    client.post('/todokanban/api/auth/login', json={
        'login_id': 'admin',
        'password': 'admin'
    })
    return client


@pytest.fixture
def app_with_user(app):
    """
    一般ユーザーを含むアプリケーション

    Returns:
        Flask: テスト用アプリケーション
    """
    db = DatabaseConnection(app.config['DATABASE_PATH'])
    user_repo = UserRepository(db)
    user_repo.create_user('testuser', 'テストユーザー', 'password123', 'user')
    return app


@pytest.fixture
def user_client(app_with_user, client):
    """一般ユーザーとしてログイン済みのクライアント"""
    client.post('/todokanban/api/auth/login', json={
        'login_id': 'testuser',
        'password': 'password123'
    })
    return client


class TestGetUsers:
    """GET /admin/users のテスト"""

    def test_get_users_as_admin(self, admin_client):
        """管理者はユーザー一覧を取得できる"""
        response = admin_client.get('/todokanban/api/admin/users')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert 'users' in data['data']
        # 少なくとも管理者ユーザーが存在
        assert len(data['data']['users']) >= 1

        # password_hashは含まれない
        for user in data['data']['users']:
            assert 'passwordHash' not in user
            assert 'userId' in user
            assert 'loginId' in user
            assert 'displayName' in user
            assert 'role' in user
            # 最終利用日時が含まれる（nullの場合もある）
            assert 'lastAccessAt' in user

    def test_get_users_without_auth(self, client):
        """未認証時は401エラー"""
        response = client.get('/todokanban/api/admin/users')

        assert response.status_code == 401
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'UNAUTHORIZED'

    def test_get_users_as_normal_user(self, app_with_user, client):
        """一般ユーザーは403エラー"""
        # 一般ユーザーでログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'testuser',
            'password': 'password123'
        })

        response = client.get('/todokanban/api/admin/users')

        assert response.status_code == 403
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'FORBIDDEN'


class TestCreateUser:
    """POST /admin/users のテスト"""

    def test_create_user_success(self, admin_client):
        """管理者は新規ユーザーを作成できる"""
        response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'newuser',
            'displayName': '新規ユーザー',
            'password': 'newpassword123'
        })

        assert response.status_code == 201
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['loginId'] == 'newuser'
        assert data['data']['displayName'] == '新規ユーザー'
        assert data['data']['role'] == 'user'
        assert 'userId' in data['data']
        assert 'passwordHash' not in data['data']

    def test_create_user_without_login_id(self, admin_client):
        """loginIdなしは400エラー"""
        response = admin_client.post('/todokanban/api/admin/users', json={
            'displayName': '新規ユーザー',
            'password': 'newpassword123'
        })

        assert response.status_code == 400
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'VALIDATION_ERROR'

    def test_create_user_without_display_name(self, admin_client):
        """displayNameなしは400エラー"""
        response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'newuser',
            'password': 'newpassword123'
        })

        assert response.status_code == 400
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'VALIDATION_ERROR'

    def test_create_user_without_password(self, admin_client):
        """passwordなしは400エラー"""
        response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'newuser',
            'displayName': '新規ユーザー'
        })

        assert response.status_code == 400
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'VALIDATION_ERROR'

    def test_create_user_duplicate_login_id(self, admin_client):
        """重複するloginIdは409エラー"""
        # 1人目を作成
        admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'duplicateuser',
            'displayName': 'ユーザー1',
            'password': 'password123'
        })

        # 同じloginIdで2人目を作成
        response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'duplicateuser',
            'displayName': 'ユーザー2',
            'password': 'password456'
        })

        assert response.status_code == 409
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'CONFLICT'

    def test_create_user_without_auth(self, client):
        """未認証時は401エラー"""
        response = client.post('/todokanban/api/admin/users', json={
            'loginId': 'newuser',
            'displayName': '新規ユーザー',
            'password': 'newpassword123'
        })

        assert response.status_code == 401

    def test_create_user_as_normal_user(self, app_with_user, client):
        """一般ユーザーは403エラー"""
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'testuser',
            'password': 'password123'
        })

        response = client.post('/todokanban/api/admin/users', json={
            'loginId': 'newuser',
            'displayName': '新規ユーザー',
            'password': 'newpassword123'
        })

        assert response.status_code == 403

    def test_created_user_can_login(self, admin_client, client):
        """作成したユーザーでログインできる"""
        # ユーザー作成
        admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'logintest',
            'displayName': 'ログインテスト',
            'password': 'testpassword'
        })

        # ログアウト
        admin_client.post('/todokanban/api/auth/logout')

        # 作成したユーザーでログイン
        response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'logintest',
            'password': 'testpassword'
        })

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['login_id'] == 'logintest'
        assert data['data']['role'] == 'user'


class TestUpdatePassword:
    """PUT /admin/users/{userId}/password のテスト"""

    def test_update_password_success(self, app, admin_client):
        """管理者はパスワードを変更できる"""
        # まずユーザーを作成
        create_response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'pwdtest',
            'displayName': 'パスワードテスト',
            'password': 'oldpassword'
        })
        user_id = create_response.get_json()['data']['userId']

        # パスワード変更
        response = admin_client.put(
            f'/todokanban/api/admin/users/{user_id}/password',
            json={'password': 'newpassword'}
        )

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True

    def test_update_password_can_login_with_new_password(self, admin_client, client):
        """変更後のパスワードでログインできる"""
        # ユーザー作成
        create_response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'pwdlogin',
            'displayName': 'パスワードログイン',
            'password': 'oldpassword'
        })
        user_id = create_response.get_json()['data']['userId']

        # パスワード変更
        admin_client.put(
            f'/todokanban/api/admin/users/{user_id}/password',
            json={'password': 'newpassword'}
        )

        # ログアウト
        admin_client.post('/todokanban/api/auth/logout')

        # 古いパスワードではログインできない
        old_response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'pwdlogin',
            'password': 'oldpassword'
        })
        assert old_response.status_code == 401

        # 新しいパスワードでログインできる
        new_response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'pwdlogin',
            'password': 'newpassword'
        })
        assert new_response.status_code == 200

    def test_update_password_without_password(self, admin_client):
        """passwordなしは400エラー"""
        # ユーザー作成
        create_response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'pwdtest2',
            'displayName': 'パスワードテスト2',
            'password': 'oldpassword'
        })
        user_id = create_response.get_json()['data']['userId']

        response = admin_client.put(
            f'/todokanban/api/admin/users/{user_id}/password',
            json={}
        )

        assert response.status_code == 400

    def test_update_password_user_not_found(self, admin_client):
        """存在しないユーザーは404エラー"""
        response = admin_client.put(
            '/todokanban/api/admin/users/99999/password',
            json={'password': 'newpassword'}
        )

        assert response.status_code == 404
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'NOT_FOUND'

    def test_update_password_without_auth(self, client):
        """未認証時は401エラー"""
        response = client.put(
            '/todokanban/api/admin/users/1/password',
            json={'password': 'newpassword'}
        )

        assert response.status_code == 401

    def test_update_password_as_normal_user(self, app_with_user, client):
        """一般ユーザーは403エラー"""
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'testuser',
            'password': 'password123'
        })

        response = client.put(
            '/todokanban/api/admin/users/1/password',
            json={'password': 'newpassword'}
        )

        assert response.status_code == 403


class TestDeleteUser:
    """DELETE /admin/users/{userId} のテスト"""

    def test_delete_user_success(self, admin_client):
        """管理者はユーザーを削除できる"""
        # ユーザー作成
        create_response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'deletetest',
            'displayName': '削除テスト',
            'password': 'password'
        })
        user_id = create_response.get_json()['data']['userId']

        # ユーザー削除
        response = admin_client.delete(
            f'/todokanban/api/admin/users/{user_id}'
        )

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True

    def test_deleted_user_cannot_login(self, admin_client, client):
        """削除されたユーザーはログインできない"""
        # ユーザー作成
        create_response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'deletelogin',
            'displayName': '削除ログイン',
            'password': 'password'
        })
        user_id = create_response.get_json()['data']['userId']

        # ユーザー削除
        admin_client.delete(f'/todokanban/api/admin/users/{user_id}')

        # ログアウト
        admin_client.post('/todokanban/api/auth/logout')

        # 削除されたユーザーでログイン試行
        response = client.post('/todokanban/api/auth/login', json={
            'login_id': 'deletelogin',
            'password': 'password'
        })

        assert response.status_code == 401

    def test_delete_user_not_found(self, admin_client):
        """存在しないユーザーは404エラー"""
        response = admin_client.delete('/todokanban/api/admin/users/99999')

        assert response.status_code == 404
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'NOT_FOUND'

    def test_cannot_delete_admin_user(self, admin_client):
        """管理者ユーザーは削除できない"""
        # 管理者（user_id=1）を削除しようとする
        response = admin_client.delete('/todokanban/api/admin/users/1')

        assert response.status_code == 400
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'VALIDATION_ERROR'

    def test_delete_user_without_auth(self, client):
        """未認証時は401エラー"""
        response = client.delete('/todokanban/api/admin/users/1')

        assert response.status_code == 401

    def test_delete_user_as_normal_user(self, app_with_user, client):
        """一般ユーザーは403エラー"""
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'testuser',
            'password': 'password123'
        })

        response = client.delete('/todokanban/api/admin/users/1')

        assert response.status_code == 403


class TestUserListContent:
    """ユーザー一覧の内容テスト"""

    def test_user_list_includes_created_users(self, admin_client):
        """作成したユーザーが一覧に含まれる"""
        # ユーザー作成
        admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'listtest1',
            'displayName': '一覧テスト1',
            'password': 'password'
        })
        admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'listtest2',
            'displayName': '一覧テスト2',
            'password': 'password'
        })

        # 一覧取得
        response = admin_client.get('/todokanban/api/admin/users')
        data = response.get_json()
        users = data['data']['users']

        login_ids = [u['loginId'] for u in users]
        assert 'listtest1' in login_ids
        assert 'listtest2' in login_ids

    def test_deleted_user_not_in_list(self, admin_client):
        """削除したユーザーは一覧に含まれない"""
        # ユーザー作成
        create_response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'deleteduser',
            'displayName': '削除済み',
            'password': 'password'
        })
        user_id = create_response.get_json()['data']['userId']

        # ユーザー削除
        admin_client.delete(f'/todokanban/api/admin/users/{user_id}')

        # 一覧取得
        response = admin_client.get('/todokanban/api/admin/users')
        data = response.get_json()
        users = data['data']['users']

        login_ids = [u['loginId'] for u in users]
        assert 'deleteduser' not in login_ids


class TestLastAccessInUserList:
    """ユーザー一覧における最終利用日時のテスト"""

    def test_last_access_at_is_null_for_new_user(self, admin_client):
        """新規作成されたユーザーの最終利用日時はnullである"""
        # ユーザー作成
        create_response = admin_client.post('/todokanban/api/admin/users', json={
            'loginId': 'newaccessuser',
            'displayName': '新規アクセステスト',
            'password': 'password'
        })
        assert create_response.status_code == 201

        # ユーザー一覧を取得
        response = admin_client.get('/todokanban/api/admin/users')
        data = response.get_json()
        users = data['data']['users']

        # 作成したユーザーを検索
        new_user = next((u for u in users if u['loginId'] == 'newaccessuser'), None)
        assert new_user is not None
        assert new_user['lastAccessAt'] is None

    def test_last_access_at_is_set_after_main_page_access(self, app, client):
        """メイン画面アクセス後は最終利用日時が設定される"""
        from app.repositories.user_repository import UserRepository
        from app.database.connection import DatabaseConnection

        # 管理者でログイン
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        # 一般ユーザーを作成
        create_response = client.post('/todokanban/api/admin/users', json={
            'loginId': 'accesseduser',
            'displayName': 'アクセス済みユーザー',
            'password': 'password123'
        })
        assert create_response.status_code == 201

        # 作成したユーザーでログイン（管理者からログアウト）
        client.post('/todokanban/api/auth/logout')
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'accesseduser',
            'password': 'password123'
        })

        # メイン画面にアクセス
        response = client.get('/todokanban/')
        assert response.status_code == 200

        # 管理者で再ログイン
        client.post('/todokanban/api/auth/logout')
        client.post('/todokanban/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin'
        })

        # ユーザー一覧を取得
        response = client.get('/todokanban/api/admin/users')
        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        users = data['data']['users']

        # アクセスしたユーザーを検索
        accessed_user = next((u for u in users if u['loginId'] == 'accesseduser'), None)
        assert accessed_user is not None
        assert accessed_user['lastAccessAt'] is not None

    def test_admin_last_access_at_remains_null(self, admin_client):
        """管理者の最終利用日時はnullのままである"""
        # 管理者画面にアクセス済み（admin_clientフィクスチャによる）

        # ユーザー一覧を取得
        response = admin_client.get('/todokanban/api/admin/users')
        data = response.get_json()
        users = data['data']['users']

        # 管理者ユーザーを検索
        admin = next((u for u in users if u['loginId'] == 'admin'), None)
        assert admin is not None
        # 管理者はメイン画面にアクセスしないため、最終利用日時はnull
        assert admin['lastAccessAt'] is None
