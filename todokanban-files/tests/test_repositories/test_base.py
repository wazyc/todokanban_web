"""
リポジトリ基底クラスのテスト

BaseRepositoryクラスの共通CRUD操作をテストする。
"""

import os
import tempfile
import pytest

from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.base import BaseRepository


class UserRepositoryForTest(BaseRepository):
    """テスト用リポジトリ（users テーブルを使用）"""

    def __init__(self, db: DatabaseConnection):
        super().__init__(db)
        self.table_name = 'users'
        self.primary_key = 'user_id'


class TestBaseRepository:
    """リポジトリ基底クラスのテスト"""

    @pytest.fixture
    def db(self):
        """テスト用データベース接続を作成"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db_conn = DatabaseConnection(db_path)
            initialize_database(db_conn)
            yield db_conn

    @pytest.fixture
    def repo(self, db):
        """テスト用リポジトリを作成"""
        return UserRepositoryForTest(db)

    def test_find_by_id(self, repo):
        """IDによる検索が正しく動作することを確認"""
        # adminユーザーは初期データとして存在
        result = repo.find_by_id(1)
        assert result is not None
        assert result['login_id'] == 'admin'

    def test_find_by_id_not_found(self, repo):
        """存在しないIDの場合Noneを返すことを確認"""
        result = repo.find_by_id(9999)
        assert result is None

    def test_find_all(self, repo, db):
        """全件取得が正しく動作することを確認"""
        # テストユーザーを追加
        with db.get_connection() as conn:
            conn.execute(
                "INSERT INTO users (login_id, display_name, password_hash) VALUES (?, ?, ?)",
                ('user1', 'ユーザー1', 'hash1')
            )
            conn.execute(
                "INSERT INTO users (login_id, display_name, password_hash) VALUES (?, ?, ?)",
                ('user2', 'ユーザー2', 'hash2')
            )

        results = repo.find_all()
        assert len(results) == 3  # admin + 2ユーザー

    def test_insert(self, repo):
        """挿入が正しく動作することを確認"""
        data = {
            'login_id': 'newuser',
            'display_name': '新規ユーザー',
            'password_hash': 'hash123'
        }
        user_id = repo.insert(data)
        assert user_id is not None
        assert user_id > 0

        # 挿入されたデータを確認
        result = repo.find_by_id(user_id)
        assert result['login_id'] == 'newuser'
        assert result['display_name'] == '新規ユーザー'

    def test_update(self, repo, db):
        """更新が正しく動作することを確認"""
        # テストユーザーを作成
        with db.get_connection() as conn:
            conn.execute(
                "INSERT INTO users (login_id, display_name, password_hash) VALUES (?, ?, ?)",
                ('updatetest', '更新前', 'hash')
            )
            user_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        # 更新
        update_data = {'display_name': '更新後'}
        result = repo.update(user_id, update_data)
        assert result is True

        # 更新されたデータを確認
        updated = repo.find_by_id(user_id)
        assert updated['display_name'] == '更新後'

    def test_update_not_found(self, repo):
        """存在しないIDの更新でFalseを返すことを確認"""
        result = repo.update(9999, {'display_name': 'test'})
        assert result is False

    def test_delete(self, repo, db):
        """削除が正しく動作することを確認"""
        # テストユーザーを作成
        with db.get_connection() as conn:
            conn.execute(
                "INSERT INTO users (login_id, display_name, password_hash) VALUES (?, ?, ?)",
                ('deletetest', '削除テスト', 'hash')
            )
            user_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        # 削除
        result = repo.delete(user_id)
        assert result is True

        # 削除されたことを確認
        assert repo.find_by_id(user_id) is None

    def test_delete_not_found(self, repo):
        """存在しないIDの削除でFalseを返すことを確認"""
        result = repo.delete(9999)
        assert result is False

    def test_count(self, repo, db):
        """件数取得が正しく動作することを確認"""
        initial_count = repo.count()
        assert initial_count == 1  # adminユーザーのみ

        # ユーザーを追加
        with db.get_connection() as conn:
            conn.execute(
                "INSERT INTO users (login_id, display_name, password_hash) VALUES (?, ?, ?)",
                ('user1', 'ユーザー1', 'hash1')
            )

        new_count = repo.count()
        assert new_count == 2

    def test_exists(self, repo):
        """存在確認が正しく動作することを確認"""
        assert repo.exists(1) is True
        assert repo.exists(9999) is False

    def test_find_by(self, repo, db):
        """条件による検索が正しく動作することを確認"""
        # テストユーザーを追加
        with db.get_connection() as conn:
            conn.execute(
                "INSERT INTO users (login_id, display_name, password_hash, role) VALUES (?, ?, ?, ?)",
                ('user1', 'ユーザー1', 'hash1', 'user')
            )
            conn.execute(
                "INSERT INTO users (login_id, display_name, password_hash, role) VALUES (?, ?, ?, ?)",
                ('user2', 'ユーザー2', 'hash2', 'user')
            )

        # roleで検索
        results = repo.find_by({'role': 'user'})
        assert len(results) == 2

        results = repo.find_by({'role': 'admin'})
        assert len(results) == 1

    def test_find_one_by(self, repo):
        """条件による単一検索が正しく動作することを確認"""
        result = repo.find_one_by({'login_id': 'admin'})
        assert result is not None
        assert result['login_id'] == 'admin'

        result = repo.find_one_by({'login_id': 'nonexistent'})
        assert result is None

    def test_row_to_dict(self, repo, db):
        """SQLite RowがDictに変換されることを確認"""
        result = repo.find_by_id(1)
        assert isinstance(result, dict)
        assert 'user_id' in result
        assert 'login_id' in result
