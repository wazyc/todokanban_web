"""
タスクリポジトリのテスト

TaskRepositoryの機能をテストする。
"""

import os
import tempfile
from datetime import date
import pytest

from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.task_repository import TaskRepository
from app.repositories.task_group_repository import TaskGroupRepository
from app.repositories.user_repository import UserRepository


@pytest.fixture
def db():
    """テスト用データベース接続を作成"""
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
def task_repository(db):
    """テスト用TaskRepositoryを作成"""
    return TaskRepository(db)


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


@pytest.fixture
def test_group(task_group_repository, test_user):
    """テスト用グループを作成"""
    group_id = task_group_repository.create_group(
        user_id=test_user['user_id'],
        group_name='テストグループ'
    )
    return {'group_id': group_id, 'user_id': test_user['user_id']}


@pytest.fixture
def another_group(task_group_repository, another_user):
    """別のユーザーのテスト用グループを作成"""
    group_id = task_group_repository.create_group(
        user_id=another_user['user_id'],
        group_name='別のグループ'
    )
    return {'group_id': group_id, 'user_id': another_user['user_id']}


class TestTaskRepositoryCreate:
    """タスク作成のテスト"""

    def test_create_task(self, task_repository, test_user, test_group):
        """タスクを作成できる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        assert task_id > 0

        task = task_repository.find_by_id(task_id)
        assert task is not None
        assert task['task_name'] == 'テストタスク'
        assert task['work_date'] == '2026-01-15'
        assert task['status'] == 'pending'
        assert task['color'] == '#5B9BD5'

    def test_create_task_with_all_fields(self, task_repository, test_user, test_group):
        """全フィールドを指定してタスクを作成できる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='詳細タスク',
            work_date='2026-01-20',
            description='タスクの説明',
            assignee='担当者A',
            color='#ED7D31'
        )

        task = task_repository.find_by_id(task_id)
        assert task['description'] == 'タスクの説明'
        assert task['assignee'] == '担当者A'
        assert task['color'] == '#ED7D31'


class TestTaskRepositoryFindByUserId:
    """ユーザーIDによるタスク検索のテスト"""

    def test_find_tasks_by_user_id(self, task_repository, test_user, test_group):
        """ユーザーIDでタスクを検索できる"""
        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='タスク1',
            work_date='2026-01-15'
        )
        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='タスク2',
            work_date='2026-01-16'
        )

        tasks = task_repository.find_by_user_id(test_user['user_id'])

        assert len(tasks) == 2

    def test_find_tasks_returns_empty_for_no_tasks(self, task_repository, test_user):
        """タスクがない場合は空リストを返す"""
        tasks = task_repository.find_by_user_id(test_user['user_id'])

        assert tasks == []

    def test_find_tasks_only_returns_own_tasks(
        self, task_repository, test_user, test_group,
        another_user, another_group
    ):
        """自分のタスクのみ取得できる"""
        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='自分のタスク',
            work_date='2026-01-15'
        )
        task_repository.create_task(
            user_id=another_user['user_id'],
            group_id=another_group['group_id'],
            task_name='他人のタスク',
            work_date='2026-01-15'
        )

        tasks = task_repository.find_by_user_id(test_user['user_id'])

        assert len(tasks) == 1
        assert tasks[0]['task_name'] == '自分のタスク'


class TestTaskRepositoryFindWithFilters:
    """フィルタ付きタスク検索のテスト"""

    def test_filter_by_status_pending(self, task_repository, test_user, test_group):
        """未完了タスクでフィルタできる"""
        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='未完了タスク',
            work_date='2026-01-15'
        )
        completed_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='完了タスク',
            work_date='2026-01-15'
        )
        task_repository.complete_task(completed_id, test_user['user_id'])

        tasks = task_repository.find_by_user_id(
            test_user['user_id'],
            status='pending'
        )

        assert len(tasks) == 1
        assert tasks[0]['task_name'] == '未完了タスク'

    def test_filter_by_status_completed(self, task_repository, test_user, test_group):
        """完了タスクでフィルタできる"""
        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='未完了タスク',
            work_date='2026-01-15'
        )
        completed_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='完了タスク',
            work_date='2026-01-15'
        )
        task_repository.complete_task(completed_id, test_user['user_id'])

        tasks = task_repository.find_by_user_id(
            test_user['user_id'],
            status='completed'
        )

        assert len(tasks) == 1
        assert tasks[0]['task_name'] == '完了タスク'

    def test_filter_by_date_range(self, task_repository, test_user, test_group):
        """日付範囲でフィルタできる"""
        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='範囲内タスク',
            work_date='2026-01-15'
        )
        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='範囲外タスク',
            work_date='2026-02-01'
        )

        tasks = task_repository.find_by_user_id(
            test_user['user_id'],
            from_date='2026-01-01',
            to_date='2026-01-31'
        )

        assert len(tasks) == 1
        assert tasks[0]['task_name'] == '範囲内タスク'


class TestTaskRepositoryUpdate:
    """タスク更新のテスト"""

    def test_update_task(self, task_repository, test_user, test_group):
        """タスクを更新できる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='旧タスク名',
            work_date='2026-01-15'
        )

        result = task_repository.update_task(
            task_id=task_id,
            user_id=test_user['user_id'],
            task_name='新タスク名',
            work_date='2026-01-20',
            description='更新された説明',
            assignee='新担当者',
            color='#3b82f6'
        )

        assert result is True

        task = task_repository.find_by_id(task_id)
        assert task['task_name'] == '新タスク名'
        assert task['work_date'] == '2026-01-20'
        assert task['description'] == '更新された説明'

    def test_update_non_existing_task(self, task_repository, test_user, test_group):
        """存在しないタスクの更新は失敗する"""
        result = task_repository.update_task(
            task_id=9999,
            user_id=test_user['user_id'],
            task_name='新タスク名',
            work_date='2026-01-20'
        )

        assert result is False

    def test_cannot_update_other_users_task(
        self, task_repository, test_user, test_group, another_user
    ):
        """他ユーザーのタスクは更新できない"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        result = task_repository.update_task(
            task_id=task_id,
            user_id=another_user['user_id'],
            task_name='変更後',
            work_date='2026-01-20'
        )

        assert result is False


class TestTaskRepositoryComplete:
    """タスク完了のテスト"""

    def test_complete_task(self, task_repository, test_user, test_group):
        """タスクを完了できる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        result = task_repository.complete_task(task_id, test_user['user_id'])

        assert result is True

        task = task_repository.find_by_id(task_id)
        assert task['status'] == 'completed'
        assert task['completed_date'] is not None

    def test_complete_task_with_custom_date(self, task_repository, test_user, test_group):
        """指定日付でタスクを完了できる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        result = task_repository.complete_task(
            task_id, test_user['user_id'],
            completed_date='2026-01-20'
        )

        assert result is True

        task = task_repository.find_by_id(task_id)
        assert task['completed_date'] == '2026-01-20'

    def test_uncomplete_task(self, task_repository, test_user, test_group):
        """タスクの完了を取り消せる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )
        task_repository.complete_task(task_id, test_user['user_id'])

        result = task_repository.uncomplete_task(task_id, test_user['user_id'])

        assert result is True

        task = task_repository.find_by_id(task_id)
        assert task['status'] == 'pending'
        assert task['completed_date'] is None

    def test_update_completed_date(self, task_repository, test_user, test_group):
        """完了日を更新できる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )
        task_repository.complete_task(task_id, test_user['user_id'], '2026-01-16')

        # 完了日を変更
        result = task_repository.update_completed_date(
            task_id, test_user['user_id'], '2026-01-20'
        )

        assert result is True

        task = task_repository.find_by_id(task_id)
        assert task['completed_date'] == '2026-01-20'

    def test_update_completed_date_only_for_completed_tasks(
        self, task_repository, test_user, test_group
    ):
        """未完了タスクの完了日は更新できない"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        # 未完了状態で完了日を更新しようとする
        result = task_repository.update_completed_date(
            task_id, test_user['user_id'], '2026-01-20'
        )

        assert result is False

        task = task_repository.find_by_id(task_id)
        assert task['completed_date'] is None


class TestTaskRepositoryDelete:
    """タスク削除のテスト"""

    def test_delete_task(self, task_repository, test_user, test_group):
        """タスクを削除できる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='削除対象',
            work_date='2026-01-15'
        )

        result = task_repository.delete_task(task_id, test_user['user_id'])

        assert result is True

        task = task_repository.find_by_id(task_id)
        assert task is None

    def test_delete_non_existing_task(self, task_repository, test_user):
        """存在しないタスクの削除は失敗する"""
        result = task_repository.delete_task(9999, test_user['user_id'])

        assert result is False

    def test_cannot_delete_other_users_task(
        self, task_repository, test_user, test_group, another_user
    ):
        """他ユーザーのタスクは削除できない"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        result = task_repository.delete_task(task_id, another_user['user_id'])

        assert result is False

        # タスクはまだ存在
        task = task_repository.find_by_id(task_id)
        assert task is not None


class TestTaskRepositoryBatchCreate:
    """タスク一括作成のテスト"""

    def test_batch_create_tasks(self, task_repository, test_user, test_group):
        """複数タスクを一括作成できる"""
        tasks_data = [
            {
                'task_name': 'タスク1',
                'work_date': '2026-01-15',
                'description': '',
                'assignee': '',
                'color': '#5B9BD5'
            },
            {
                'task_name': 'タスク2',
                'work_date': '2026-01-16',
                'description': '説明2',
                'assignee': '担当者',
                'color': '#ED7D31'
            }
        ]

        task_ids = task_repository.batch_create_tasks(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            tasks=tasks_data
        )

        assert len(task_ids) == 2

        task1 = task_repository.find_by_id(task_ids[0])
        assert task1['task_name'] == 'タスク1'

        task2 = task_repository.find_by_id(task_ids[1])
        assert task2['task_name'] == 'タスク2'
        assert task2['assignee'] == '担当者'

    def test_batch_create_empty_list(self, task_repository, test_user, test_group):
        """空のリストでは何も作成しない"""
        task_ids = task_repository.batch_create_tasks(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            tasks=[]
        )

        assert task_ids == []


class TestTaskRepositoryFindByIdAndUser:
    """IDとユーザーIDによるタスク検索のテスト"""

    def test_find_task_by_id_and_user(self, task_repository, test_user, test_group):
        """IDとユーザーIDでタスクを検索できる"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        task = task_repository.find_by_id_and_user(task_id, test_user['user_id'])

        assert task is not None
        assert task['task_id'] == task_id

    def test_find_task_by_id_returns_none_for_other_user(
        self, task_repository, test_user, test_group, another_user
    ):
        """他ユーザーのタスクはNoneを返す"""
        task_id = task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        task = task_repository.find_by_id_and_user(task_id, another_user['user_id'])

        assert task is None


class TestTaskRepositoryFindByGroupId:
    """グループIDによるタスク検索のテスト"""

    def test_find_tasks_by_group_id(
        self, task_repository, task_group_repository, test_user, test_group
    ):
        """グループIDでタスクを検索できる"""
        # 同一ユーザーで別グループを作成
        another_group_id = task_group_repository.create_group(
            user_id=test_user['user_id'],
            group_name='別グループ'
        )

        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=test_group['group_id'],
            task_name='グループ1タスク',
            work_date='2026-01-15'
        )
        task_repository.create_task(
            user_id=test_user['user_id'],
            group_id=another_group_id,
            task_name='グループ2タスク',
            work_date='2026-01-15'
        )

        tasks = task_repository.find_by_group_id(
            test_group['group_id'],
            test_user['user_id']
        )

        assert len(tasks) == 1
        assert tasks[0]['task_name'] == 'グループ1タスク'
