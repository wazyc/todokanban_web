"""
ユーザーリポジトリのテスト

UserRepositoryの機能をテストする。
"""

import os
import tempfile
import pytest
import bcrypt

from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.user_repository import UserRepository


@pytest.fixture
def db():
    """
    テスト用データベース接続を作成

    Returns:
        DatabaseConnection: テスト用データベース接続
    """
    # テスト用一時ファイル
    fd, path = tempfile.mkstemp()

    db_connection = DatabaseConnection(path)

    # データベースを初期化（テーブル作成）
    initialize_database(db_connection)

    yield db_connection

    # クリーンアップ
    os.close(fd)
    os.unlink(path)


@pytest.fixture
def user_repository(db):
    """
    テスト用UserRepositoryを作成

    Args:
        db: テスト用データベース接続

    Returns:
        UserRepository: テスト用リポジトリ
    """
    return UserRepository(db)


class TestUserRepositoryFindByLoginId:
    """login_idによるユーザー検索のテスト"""

    def test_find_existing_user(self, user_repository):
        """存在するユーザーを検索できる"""
        # デフォルト管理者ユーザーを検索
        user = user_repository.find_by_login_id('admin')

        assert user is not None
        assert user['login_id'] == 'admin'
        assert user['display_name'] == '管理者'
        assert user['role'] == 'admin'

    def test_find_non_existing_user(self, user_repository):
        """存在しないユーザーはNoneを返す"""
        user = user_repository.find_by_login_id('nonexistent')

        assert user is None


class TestUserRepositoryAuthenticate:
    """ユーザー認証のテスト"""

    def test_authenticate_with_valid_credentials(self, user_repository):
        """正しい認証情報で認証できる"""
        # デフォルト管理者（admin/admin）で認証
        user = user_repository.authenticate('admin', 'admin')

        assert user is not None
        assert user['login_id'] == 'admin'
        # password_hashは結果に含まれない
        assert 'password_hash' not in user

    def test_authenticate_with_invalid_password(self, user_repository):
        """間違ったパスワードでは認証失敗"""
        user = user_repository.authenticate('admin', 'wrongpassword')

        assert user is None

    def test_authenticate_with_non_existing_user(self, user_repository):
        """存在しないユーザーでは認証失敗"""
        user = user_repository.authenticate('nonexistent', 'password')

        assert user is None


class TestUserRepositoryCreateUser:
    """ユーザー作成のテスト"""

    def test_create_user_successfully(self, user_repository):
        """ユーザーを正常に作成できる"""
        user_id = user_repository.create_user(
            login_id='testuser',
            display_name='テストユーザー',
            password='testpassword',
            role='user'
        )

        assert user_id > 0

        # 作成されたユーザーを確認
        user = user_repository.find_by_login_id('testuser')
        assert user is not None
        assert user['display_name'] == 'テストユーザー'
        assert user['role'] == 'user'

    def test_create_user_with_duplicate_login_id(self, user_repository):
        """重複するlogin_idでユーザー作成は失敗する"""
        import sqlite3

        with pytest.raises(sqlite3.IntegrityError):
            user_repository.create_user(
                login_id='admin',  # 既に存在
                display_name='重複ユーザー',
                password='password',
                role='user'
            )

    def test_created_user_can_authenticate(self, user_repository):
        """作成したユーザーで認証できる"""
        user_repository.create_user(
            login_id='newuser',
            display_name='新規ユーザー',
            password='mypassword123',
            role='user'
        )

        user = user_repository.authenticate('newuser', 'mypassword123')
        assert user is not None
        assert user['login_id'] == 'newuser'


class TestUserRepositoryUpdatePassword:
    """パスワード更新のテスト"""

    def test_update_password_successfully(self, user_repository):
        """パスワードを正常に更新できる"""
        # ユーザーを作成
        user_id = user_repository.create_user(
            login_id='pwdtest',
            display_name='パスワードテスト',
            password='oldpassword',
            role='user'
        )

        # パスワードを更新
        result = user_repository.update_password(user_id, 'newpassword')
        assert result is True

        # 新しいパスワードで認証できる
        user = user_repository.authenticate('pwdtest', 'newpassword')
        assert user is not None

        # 古いパスワードでは認証できない
        user = user_repository.authenticate('pwdtest', 'oldpassword')
        assert user is None

    def test_update_password_for_non_existing_user(self, user_repository):
        """存在しないユーザーのパスワード更新は失敗する"""
        result = user_repository.update_password(9999, 'newpassword')
        assert result is False


class TestUserRepositoryGetAllUsers:
    """全ユーザー取得のテスト"""

    def test_get_all_users(self, user_repository):
        """全ユーザーを取得できる"""
        # 追加ユーザーを作成
        user_repository.create_user(
            login_id='user1',
            display_name='ユーザー1',
            password='password1',
            role='user'
        )
        user_repository.create_user(
            login_id='user2',
            display_name='ユーザー2',
            password='password2',
            role='user'
        )

        users = user_repository.get_all_users()

        # デフォルト管理者 + 2ユーザー = 3
        assert len(users) >= 3

        # password_hashは含まれない
        for user in users:
            assert 'password_hash' not in user

    def test_get_all_users_ordered_by_login_id(self, user_repository):
        """ユーザーはlogin_id順でソートされる"""
        user_repository.create_user(
            login_id='zzzuser',
            display_name='ZZZユーザー',
            password='password',
            role='user'
        )
        user_repository.create_user(
            login_id='aaauser',
            display_name='AAAユーザー',
            password='password',
            role='user'
        )

        users = user_repository.get_all_users()
        login_ids = [u['login_id'] for u in users]

        # ソートされていることを確認
        assert login_ids == sorted(login_ids)


class TestUserRepositoryDeleteUser:
    """ユーザー削除のテスト"""

    def test_delete_user_successfully(self, user_repository):
        """ユーザーを正常に削除できる"""
        user_id = user_repository.create_user(
            login_id='deletetest',
            display_name='削除テスト',
            password='password',
            role='user'
        )

        result = user_repository.delete(user_id)
        assert result is True

        # 削除されたことを確認
        user = user_repository.find_by_login_id('deletetest')
        assert user is None

    def test_delete_non_existing_user(self, user_repository):
        """存在しないユーザーの削除は失敗する"""
        result = user_repository.delete(9999)
        assert result is False


class TestPasswordHashing:
    """パスワードハッシュ化のテスト"""

    def test_password_is_hashed(self, user_repository):
        """パスワードがハッシュ化されて保存される"""
        user_repository.create_user(
            login_id='hashtest',
            display_name='ハッシュテスト',
            password='plainpassword',
            role='user'
        )

        # 直接DBからパスワードハッシュを取得
        user = user_repository.find_one_by({'login_id': 'hashtest'})
        assert user is not None
        assert user['password_hash'] != 'plainpassword'
        assert user['password_hash'].startswith('$2b$')  # bcryptハッシュ

    def test_same_password_different_hash(self, user_repository):
        """同じパスワードでも異なるハッシュが生成される"""
        user_repository.create_user(
            login_id='hash1',
            display_name='ハッシュテスト1',
            password='samepassword',
            role='user'
        )
        user_repository.create_user(
            login_id='hash2',
            display_name='ハッシュテスト2',
            password='samepassword',
            role='user'
        )

        user1 = user_repository.find_one_by({'login_id': 'hash1'})
        user2 = user_repository.find_one_by({'login_id': 'hash2'})

        # 同じパスワードでも異なるハッシュ（ソルトが異なるため）
        assert user1['password_hash'] != user2['password_hash']
