"""
担当者マスタリポジトリのテスト

AssigneeRepositoryの各メソッドをテストする。
"""

import sqlite3
import tempfile
import pytest

from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.assignee_repository import AssigneeRepository


@pytest.fixture
def db():
    """テスト用データベース接続を作成"""
    import os
    db_fd, db_path = tempfile.mkstemp()
    db_connection = DatabaseConnection(db_path)
    initialize_database(db_connection)
    yield db_connection
    os.close(db_fd)
    os.unlink(db_path)


@pytest.fixture
def repo(db):
    """担当者マスタリポジトリを作成"""
    return AssigneeRepository(db)


@pytest.fixture
def setup_users(db):
    """テスト用ユーザーを作成"""
    with db.get_connection() as conn:
        # 一般ユーザーを2名作成
        conn.execute("""
            INSERT INTO users (user_id, login_id, display_name, password_hash, role)
            VALUES (10, 'user1', 'ユーザー1', 'hash1', 'user')
        """)
        conn.execute("""
            INSERT INTO users (user_id, login_id, display_name, password_hash, role)
            VALUES (20, 'user2', 'ユーザー2', 'hash2', 'user')
        """)
    return {'user1_id': 10, 'user2_id': 20}


class TestFindByUserId:
    """find_by_user_idのテスト"""

    def test_returns_empty_when_no_assignees(self, repo, setup_users):
        """担当者が登録されていない場合は空リストを返す"""
        user_id = setup_users['user1_id']
        result = repo.find_by_user_id(user_id)
        assert result == []

    def test_returns_assignees_for_user(self, repo, setup_users):
        """ユーザーに紐付く担当者一覧を返す"""
        user_id = setup_users['user1_id']
        
        # 担当者を登録
        repo.create(user_id, '山田太郎')
        repo.create(user_id, '佐藤花子')
        
        result = repo.find_by_user_id(user_id)
        
        assert len(result) == 2
        names = [a['assignee_name'] for a in result]
        assert '山田太郎' in names
        assert '佐藤花子' in names

    def test_only_returns_own_assignees(self, repo, setup_users):
        """自分の担当者のみ返す（他ユーザーの担当者は含まない）"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        # user1の担当者
        repo.create(user1_id, '山田太郎')
        # user2の担当者
        repo.create(user2_id, '鈴木一郎')
        
        result = repo.find_by_user_id(user1_id)
        
        assert len(result) == 1
        assert result[0]['assignee_name'] == '山田太郎'

    def test_returns_assignees_in_name_order(self, repo, setup_users):
        """担当者名順で返す（ASC順）"""
        user_id = setup_users['user1_id']
        
        # アルファベット/数字を使って確実にソート順をテスト
        repo.create(user_id, 'B担当者')
        repo.create(user_id, 'A担当者')
        repo.create(user_id, 'C担当者')
        
        result = repo.find_by_user_id(user_id)
        
        names = [a['assignee_name'] for a in result]
        assert names == ['A担当者', 'B担当者', 'C担当者']


class TestFindByIdAndUser:
    """find_by_id_and_userのテスト"""

    def test_returns_assignee_when_exists(self, repo, setup_users):
        """担当者が存在する場合は担当者情報を返す"""
        user_id = setup_users['user1_id']
        assignee_id = repo.create(user_id, '山田太郎')
        
        result = repo.find_by_id_and_user(assignee_id, user_id)
        
        assert result is not None
        assert result['assignee_id'] == assignee_id
        assert result['assignee_name'] == '山田太郎'
        assert result['user_id'] == user_id

    def test_returns_none_when_not_exists(self, repo, setup_users):
        """担当者が存在しない場合はNoneを返す"""
        user_id = setup_users['user1_id']
        result = repo.find_by_id_and_user(999, user_id)
        assert result is None

    def test_returns_none_for_other_user(self, repo, setup_users):
        """他ユーザーの担当者はNoneを返す"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        assignee_id = repo.create(user1_id, '山田太郎')
        
        result = repo.find_by_id_and_user(assignee_id, user2_id)
        assert result is None


class TestCreate:
    """createのテスト"""

    def test_creates_assignee(self, repo, setup_users):
        """担当者を作成できる"""
        user_id = setup_users['user1_id']
        assignee_id = repo.create(user_id, '山田太郎')
        
        assert assignee_id > 0
        
        # 取得して確認
        result = repo.find_by_id_and_user(assignee_id, user_id)
        assert result is not None
        assert result['assignee_name'] == '山田太郎'

    def test_creates_with_created_at(self, repo, setup_users):
        """作成日時が自動設定される"""
        user_id = setup_users['user1_id']
        assignee_id = repo.create(user_id, '山田太郎')
        
        result = repo.find_by_id_and_user(assignee_id, user_id)
        assert result['created_at'] is not None

    def test_raises_error_on_duplicate_name(self, repo, setup_users):
        """同一ユーザー内で同名の担当者はエラー"""
        user_id = setup_users['user1_id']
        repo.create(user_id, '山田太郎')
        
        with pytest.raises(sqlite3.IntegrityError):
            repo.create(user_id, '山田太郎')

    def test_allows_same_name_for_different_users(self, repo, setup_users):
        """異なるユーザーでは同名の担当者を作成できる"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        id1 = repo.create(user1_id, '山田太郎')
        id2 = repo.create(user2_id, '山田太郎')
        
        assert id1 > 0
        assert id2 > 0
        assert id1 != id2


class TestUpdate:
    """updateのテスト"""

    def test_updates_assignee_name(self, repo, setup_users):
        """担当者名を更新できる"""
        user_id = setup_users['user1_id']
        assignee_id = repo.create(user_id, '山田太郎')
        
        result = repo.update(assignee_id, user_id, '山田花子')
        
        assert result is True
        
        # 取得して確認
        assignee = repo.find_by_id_and_user(assignee_id, user_id)
        assert assignee['assignee_name'] == '山田花子'

    def test_returns_false_when_not_exists(self, repo, setup_users):
        """存在しない担当者の更新はFalseを返す"""
        user_id = setup_users['user1_id']
        result = repo.update(999, user_id, '山田花子')
        assert result is False

    def test_returns_false_for_other_user(self, repo, setup_users):
        """他ユーザーの担当者は更新できない"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        assignee_id = repo.create(user1_id, '山田太郎')
        
        result = repo.update(assignee_id, user2_id, '山田花子')
        
        assert result is False
        
        # 元の値のまま
        assignee = repo.find_by_id_and_user(assignee_id, user1_id)
        assert assignee['assignee_name'] == '山田太郎'

    def test_raises_error_on_duplicate_name(self, repo, setup_users):
        """既存の担当者名への更新はエラー"""
        user_id = setup_users['user1_id']
        repo.create(user_id, '山田太郎')
        assignee_id2 = repo.create(user_id, '佐藤花子')
        
        with pytest.raises(sqlite3.IntegrityError):
            repo.update(assignee_id2, user_id, '山田太郎')


class TestDelete:
    """deleteのテスト"""

    def test_deletes_assignee(self, repo, setup_users):
        """担当者を削除できる"""
        user_id = setup_users['user1_id']
        assignee_id = repo.create(user_id, '山田太郎')
        
        result = repo.delete_by_id_and_user(assignee_id, user_id)
        
        assert result is True
        
        # 取得できないことを確認
        assignee = repo.find_by_id_and_user(assignee_id, user_id)
        assert assignee is None

    def test_returns_false_when_not_exists(self, repo, setup_users):
        """存在しない担当者の削除はFalseを返す"""
        user_id = setup_users['user1_id']
        result = repo.delete_by_id_and_user(999, user_id)
        assert result is False

    def test_returns_false_for_other_user(self, repo, setup_users):
        """他ユーザーの担当者は削除できない"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        assignee_id = repo.create(user1_id, '山田太郎')
        
        result = repo.delete_by_id_and_user(assignee_id, user2_id)
        
        assert result is False
        
        # 削除されていないことを確認
        assignee = repo.find_by_id_and_user(assignee_id, user1_id)
        assert assignee is not None


class TestExistsByName:
    """exists_by_nameのテスト"""

    def test_returns_true_when_exists(self, repo, setup_users):
        """担当者が存在する場合はTrueを返す"""
        user_id = setup_users['user1_id']
        repo.create(user_id, '山田太郎')
        
        result = repo.exists_by_name(user_id, '山田太郎')
        assert result is True

    def test_returns_false_when_not_exists(self, repo, setup_users):
        """担当者が存在しない場合はFalseを返す"""
        user_id = setup_users['user1_id']
        result = repo.exists_by_name(user_id, '山田太郎')
        assert result is False

    def test_returns_false_for_other_user(self, repo, setup_users):
        """他ユーザーの担当者名はFalseを返す"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        repo.create(user1_id, '山田太郎')
        
        result = repo.exists_by_name(user2_id, '山田太郎')
        assert result is False
