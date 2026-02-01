"""
タスクグループリポジトリのテスト

TaskGroupRepositoryの機能をテストする。
"""

import os
import tempfile
import pytest

from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.task_group_repository import TaskGroupRepository
from app.repositories.user_repository import UserRepository


@pytest.fixture
def db():
    """
    テスト用データベース接続を作成

    Returns:
        DatabaseConnection: テスト用データベース接続
    """
    fd, path = tempfile.mkstemp()

    db_connection = DatabaseConnection(path)
    initialize_database(db_connection)

    yield db_connection

    os.close(fd)
    os.unlink(path)


@pytest.fixture
def user_repository(db):
    """テスト用UserRepositoryを作成"""
    return UserRepository(db)


@pytest.fixture
def task_group_repository(db):
    """テスト用TaskGroupRepositoryを作成"""
    return TaskGroupRepository(db)


@pytest.fixture
def test_user(user_repository):
    """テスト用ユーザーを作成"""
    user_id = user_repository.create_user(
        login_id='testuser',
        display_name='テストユーザー',
        password='password',
        role='user'
    )
    return {'user_id': user_id, 'login_id': 'testuser'}


@pytest.fixture
def another_user(user_repository):
    """別のテスト用ユーザーを作成"""
    user_id = user_repository.create_user(
        login_id='anotheruser',
        display_name='別のユーザー',
        password='password',
        role='user'
    )
    return {'user_id': user_id, 'login_id': 'anotheruser'}


class TestTaskGroupRepositoryCreate:
    """タスクグループ作成のテスト"""

    def test_create_group_with_name(self, task_group_repository, test_user):
        """グループ名付きでタスクグループを作成できる"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='テストグループ'
        )

        assert group_id > 0

        group = task_group_repository.find_by_id(group_id)
        assert group is not None
        assert group['group_name'] == 'テストグループ'
        assert group['user_id'] == test_user['user_id']

    def test_create_group_without_name(self, task_group_repository, test_user):
        """グループ名なしでタスクグループを作成できる"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id']
        )

        assert group_id > 0

        group = task_group_repository.find_by_id(group_id)
        assert group is not None
        assert group['group_name'] is None

    def test_create_group_with_empty_name(self, task_group_repository, test_user):
        """空のグループ名でタスクグループを作成できる"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name=''
        )

        assert group_id > 0

        group = task_group_repository.find_by_id(group_id)
        assert group is not None
        assert group['group_name'] == ''


class TestTaskGroupRepositoryFindByUserId:
    """ユーザーIDによるグループ検索のテスト"""

    def test_find_groups_by_user_id(self, task_group_repository, test_user):
        """ユーザーIDでグループを検索できる"""
        task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='グループ1'
        )
        task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='グループ2'
        )

        groups = task_group_repository.find_by_user_id(test_user['user_id'])

        assert len(groups) == 2

    def test_find_groups_returns_empty_for_no_groups(self, task_group_repository, test_user):
        """グループが存在しない場合は空リストを返す"""
        groups = task_group_repository.find_by_user_id(test_user['user_id'])

        assert groups == []

    def test_find_groups_only_returns_own_groups(
        self, task_group_repository, test_user, another_user
    ):
        """自分のグループのみ取得できる"""
        task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='自分のグループ'
        )
        task_group_repository.create_group(
            user_id=another_user['user_id'],
            group_name='他人のグループ'
        )

        groups = task_group_repository.find_by_user_id(test_user['user_id'])

        assert len(groups) == 1
        assert groups[0]['group_name'] == '自分のグループ'


class TestTaskGroupRepositoryUpdate:
    """タスクグループ更新のテスト"""

    def test_update_group_name(self, task_group_repository, test_user):
        """グループ名を更新できる"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='旧グループ名'
        )

        result = task_group_repository.update_group_name(
            group_id=group_id,
            user_id=test_user['user_id'],
            group_name='新グループ名'
        )

        assert result is True

        group = task_group_repository.find_by_id(group_id)
        assert group['group_name'] == '新グループ名'

    def test_update_non_existing_group(self, task_group_repository, test_user):
        """存在しないグループの更新は失敗する"""
        result = task_group_repository.update_group_name(
            group_id=9999,
            user_id=test_user['user_id'],
            group_name='新グループ名'
        )

        assert result is False

    def test_cannot_update_other_users_group(
        self, task_group_repository, test_user, another_user
    ):
        """他ユーザーのグループは更新できない"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='テストグループ'
        )

        result = task_group_repository.update_group_name(
            group_id=group_id,
            user_id=another_user['user_id'],
            group_name='変更後'
        )

        assert result is False

        # 元の名前のまま
        group = task_group_repository.find_by_id(group_id)
        assert group['group_name'] == 'テストグループ'


class TestTaskGroupRepositoryDelete:
    """タスクグループ削除のテスト"""

    def test_delete_group(self, task_group_repository, test_user):
        """グループを削除できる"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='削除対象'
        )

        result = task_group_repository.delete_group(
            group_id=group_id,
            user_id=test_user['user_id']
        )

        assert result is True

        group = task_group_repository.find_by_id(group_id)
        assert group is None

    def test_delete_non_existing_group(self, task_group_repository, test_user):
        """存在しないグループの削除は失敗する"""
        result = task_group_repository.delete_group(
            group_id=9999,
            user_id=test_user['user_id']
        )

        assert result is False

    def test_cannot_delete_other_users_group(
        self, task_group_repository, test_user, another_user
    ):
        """他ユーザーのグループは削除できない"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='テストグループ'
        )

        result = task_group_repository.delete_group(
            group_id=group_id,
            user_id=another_user['user_id']
        )

        assert result is False

        # グループはまだ存在する
        group = task_group_repository.find_by_id(group_id)
        assert group is not None


class TestTaskGroupRepositoryFindByIdAndUser:
    """IDとユーザーIDによるグループ検索のテスト"""

    def test_find_group_by_id_and_user(self, task_group_repository, test_user):
        """IDとユーザーIDでグループを検索できる"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='テストグループ'
        )

        group = task_group_repository.find_by_id_and_user(
            group_id=group_id,
            user_id=test_user['user_id']
        )

        assert group is not None
        assert group['group_id'] == group_id

    def test_find_group_by_id_returns_none_for_other_user(
        self, task_group_repository, test_user, another_user
    ):
        """他ユーザーのグループはNoneを返す"""
        group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='テストグループ'
        )

        group = task_group_repository.find_by_id_and_user(
            group_id=group_id,
            user_id=another_user['user_id']
        )

        assert group is None


class TestTaskGroupRepositoryWithStatus:
    """ステータス情報付きグループ取得のテスト"""

    def test_find_groups_with_status(self, task_group_repository, test_user):
        """ステータス情報付きでグループを取得できる"""
        task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='テストグループ'
        )

        groups = task_group_repository.find_by_user_id_with_status(
            user_id=test_user['user_id']
        )

        assert len(groups) == 1
        # ビューから取得する列が含まれることを確認
        assert 'group_id' in groups[0]
        assert 'group_name' in groups[0]
        assert 'total_tasks' in groups[0]
        assert 'completed_tasks' in groups[0]
        assert 'group_status' in groups[0]

    def test_empty_group_has_zero_tasks(self, task_group_repository, test_user):
        """タスクのないグループはtotal_tasksが0"""
        task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='空のグループ'
        )

        groups = task_group_repository.find_by_user_id_with_status(
            user_id=test_user['user_id']
        )

        assert groups[0]['total_tasks'] == 0
        assert groups[0]['completed_tasks'] == 0
