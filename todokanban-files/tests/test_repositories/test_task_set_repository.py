"""
タスクセットリポジトリのテスト

TaskSetRepositoryの各メソッドをテストする。
"""

import os
import tempfile
import pytest

from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.task_set_repository import TaskSetRepository


@pytest.fixture
def db():
    """テスト用データベース接続を作成"""
    db_fd, db_path = tempfile.mkstemp()
    db_connection = DatabaseConnection(db_path)
    initialize_database(db_connection)
    yield db_connection
    os.close(db_fd)
    os.unlink(db_path)


@pytest.fixture
def repo(db):
    """タスクセットリポジトリを作成"""
    return TaskSetRepository(db)


@pytest.fixture
def setup_users(db):
    """テスト用ユーザーを作成"""
    with db.get_connection() as conn:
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

    def test_returns_empty_when_no_task_sets(self, repo, setup_users):
        """タスクセットが登録されていない場合は空リストを返す"""
        user_id = setup_users['user1_id']
        result = repo.find_by_user_id(user_id)
        assert result == []

    def test_returns_task_sets_for_user(self, repo, setup_users):
        """ユーザーに紐付くタスクセット一覧を返す"""
        user_id = setup_users['user1_id']
        
        repo.create(user_id, 'タスクセット1', '説明1', [])
        repo.create(user_id, 'タスクセット2', '説明2', [])
        
        result = repo.find_by_user_id(user_id)
        
        assert len(result) == 2
        names = [ts['task_set_name'] for ts in result]
        assert 'タスクセット1' in names
        assert 'タスクセット2' in names

    def test_only_returns_own_task_sets(self, repo, setup_users):
        """自分のタスクセットのみ返す"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        repo.create(user1_id, 'タスクセット1', None, [])
        repo.create(user2_id, 'タスクセット2', None, [])
        
        result = repo.find_by_user_id(user1_id)
        
        assert len(result) == 1
        assert result[0]['task_set_name'] == 'タスクセット1'


class TestFindByIdWithItems:
    """find_by_id_with_itemsのテスト"""

    def test_returns_task_set_with_items(self, repo, setup_users):
        """タスクセットと明細を返す"""
        user_id = setup_users['user1_id']
        
        items = [
            {'task_name': 'タスク1', 'description': '説明1', 'days_offset': 0, 'color': '#3b82f6'},
            {'task_name': 'タスク2', 'description': '説明2', 'days_offset': 1, 'color': '#10b981'},
        ]
        task_set_id = repo.create(user_id, 'タスクセット', '説明', items)
        
        result = repo.find_by_id_with_items(task_set_id, user_id)
        
        assert result is not None
        assert result['task_set_name'] == 'タスクセット'
        assert result['description'] == '説明'
        assert len(result['items']) == 2
        assert result['items'][0]['task_name'] == 'タスク1'
        assert result['items'][1]['task_name'] == 'タスク2'

    def test_returns_items_in_order(self, repo, setup_users):
        """明細はitem_order順で返す"""
        user_id = setup_users['user1_id']
        
        items = [
            {'task_name': 'タスクA', 'description': None, 'days_offset': 0, 'color': '#3b82f6'},
            {'task_name': 'タスクB', 'description': None, 'days_offset': 0, 'color': '#3b82f6'},
            {'task_name': 'タスクC', 'description': None, 'days_offset': 0, 'color': '#3b82f6'},
        ]
        task_set_id = repo.create(user_id, 'タスクセット', None, items)
        
        result = repo.find_by_id_with_items(task_set_id, user_id)
        
        names = [item['task_name'] for item in result['items']]
        assert names == ['タスクA', 'タスクB', 'タスクC']

    def test_returns_none_when_not_exists(self, repo, setup_users):
        """タスクセットが存在しない場合はNoneを返す"""
        user_id = setup_users['user1_id']
        result = repo.find_by_id_with_items(999, user_id)
        assert result is None

    def test_returns_none_for_other_user(self, repo, setup_users):
        """他ユーザーのタスクセットはNoneを返す"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        task_set_id = repo.create(user1_id, 'タスクセット', None, [])
        
        result = repo.find_by_id_with_items(task_set_id, user2_id)
        assert result is None


class TestCreate:
    """createのテスト"""

    def test_creates_task_set_with_items(self, repo, setup_users):
        """タスクセットと明細を作成できる"""
        user_id = setup_users['user1_id']
        
        items = [
            {'task_name': 'タスク1', 'description': '説明1', 'days_offset': 0, 'color': '#3b82f6'},
            {'task_name': 'タスク2', 'description': None, 'days_offset': 5, 'color': '#10b981'},
        ]
        task_set_id = repo.create(user_id, 'タスクセット', '説明', items)
        
        assert task_set_id > 0
        
        result = repo.find_by_id_with_items(task_set_id, user_id)
        assert result is not None
        assert result['task_set_name'] == 'タスクセット'
        assert len(result['items']) == 2

    def test_creates_task_set_without_items(self, repo, setup_users):
        """明細なしでタスクセットを作成できる"""
        user_id = setup_users['user1_id']
        
        task_set_id = repo.create(user_id, 'タスクセット', None, [])
        
        result = repo.find_by_id_with_items(task_set_id, user_id)
        assert result is not None
        assert result['items'] == []

    def test_assigns_correct_item_order(self, repo, setup_users):
        """明細に正しい順序番号を割り当てる"""
        user_id = setup_users['user1_id']
        
        items = [
            {'task_name': 'タスク1', 'description': None, 'days_offset': 0, 'color': '#3b82f6'},
            {'task_name': 'タスク2', 'description': None, 'days_offset': 0, 'color': '#3b82f6'},
            {'task_name': 'タスク3', 'description': None, 'days_offset': 0, 'color': '#3b82f6'},
        ]
        task_set_id = repo.create(user_id, 'タスクセット', None, items)
        
        result = repo.find_by_id_with_items(task_set_id, user_id)
        orders = [item['item_order'] for item in result['items']]
        assert orders == [1, 2, 3]


class TestUpdate:
    """updateのテスト"""

    def test_updates_task_set_name_and_description(self, repo, setup_users):
        """タスクセット名と説明を更新できる"""
        user_id = setup_users['user1_id']
        
        task_set_id = repo.create(user_id, '旧名前', '旧説明', [])
        
        result = repo.update(task_set_id, user_id, '新名前', '新説明', [])
        
        assert result is True
        
        updated = repo.find_by_id_with_items(task_set_id, user_id)
        assert updated['task_set_name'] == '新名前'
        assert updated['description'] == '新説明'

    def test_updates_items(self, repo, setup_users):
        """明細を更新できる"""
        user_id = setup_users['user1_id']
        
        items = [{'task_name': '旧タスク', 'description': None, 'days_offset': 0, 'color': '#3b82f6'}]
        task_set_id = repo.create(user_id, 'タスクセット', None, items)
        
        new_items = [
            {'task_name': '新タスク1', 'description': None, 'days_offset': 1, 'color': '#10b981'},
            {'task_name': '新タスク2', 'description': None, 'days_offset': 2, 'color': '#f59e0b'},
        ]
        repo.update(task_set_id, user_id, 'タスクセット', None, new_items)
        
        updated = repo.find_by_id_with_items(task_set_id, user_id)
        assert len(updated['items']) == 2
        assert updated['items'][0]['task_name'] == '新タスク1'
        assert updated['items'][1]['task_name'] == '新タスク2'

    def test_returns_false_when_not_exists(self, repo, setup_users):
        """存在しないタスクセットの更新はFalseを返す"""
        user_id = setup_users['user1_id']
        result = repo.update(999, user_id, '名前', None, [])
        assert result is False

    def test_returns_false_for_other_user(self, repo, setup_users):
        """他ユーザーのタスクセットは更新できない"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        task_set_id = repo.create(user1_id, '元の名前', None, [])
        
        result = repo.update(task_set_id, user2_id, '新名前', None, [])
        
        assert result is False
        
        # 元の値のまま
        original = repo.find_by_id_with_items(task_set_id, user1_id)
        assert original['task_set_name'] == '元の名前'


class TestDelete:
    """deleteのテスト"""

    def test_deletes_task_set_and_items(self, repo, setup_users):
        """タスクセットと明細を削除できる"""
        user_id = setup_users['user1_id']
        
        items = [{'task_name': 'タスク', 'description': None, 'days_offset': 0, 'color': '#3b82f6'}]
        task_set_id = repo.create(user_id, 'タスクセット', None, items)
        
        result = repo.delete_by_id_and_user(task_set_id, user_id)
        
        assert result is True
        
        deleted = repo.find_by_id_with_items(task_set_id, user_id)
        assert deleted is None

    def test_returns_false_when_not_exists(self, repo, setup_users):
        """存在しないタスクセットの削除はFalseを返す"""
        user_id = setup_users['user1_id']
        result = repo.delete_by_id_and_user(999, user_id)
        assert result is False

    def test_returns_false_for_other_user(self, repo, setup_users):
        """他ユーザーのタスクセットは削除できない"""
        user1_id = setup_users['user1_id']
        user2_id = setup_users['user2_id']
        
        task_set_id = repo.create(user1_id, 'タスクセット', None, [])
        
        result = repo.delete_by_id_and_user(task_set_id, user2_id)
        
        assert result is False
        
        # 削除されていない
        exists = repo.find_by_id_with_items(task_set_id, user1_id)
        assert exists is not None
