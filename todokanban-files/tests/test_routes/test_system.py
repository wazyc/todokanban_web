"""
システム設定APIのテスト

システム設定のAPIをテストする。
"""

import os
import tempfile
import json
import pytest

from app import create_app
from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.user_repository import UserRepository
from app.repositories.task_group_repository import TaskGroupRepository
from app.repositories.task_repository import TaskRepository
from app.repositories.assignee_repository import AssigneeRepository
from app.repositories.task_set_repository import TaskSetRepository


@pytest.fixture
def app():
    """テスト用Flaskアプリケーションを作成"""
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

    # テスト用ユーザーを作成
    user_repo = UserRepository(db)
    user1_id = user_repo.create_user(
        login_id='testuser',
        display_name='テストユーザー',
        password='password123',
        role='user'
    )
    user2_id = user_repo.create_user(
        login_id='otheruser',
        display_name='他のユーザー',
        password='password456',
        role='user'
    )

    # user1のデータを作成
    group_repo = TaskGroupRepository(db)
    group_id = group_repo.create_group(user1_id, 'テストグループ')

    task_repo = TaskRepository(db)
    task_repo.create_task(
        user_id=user1_id,
        group_id=group_id,
        task_name='テストタスク',
        work_date='2026-01-20'
    )

    assignee_repo = AssigneeRepository(db)
    assignee_repo.create(user1_id, '山田太郎')

    task_set_repo = TaskSetRepository(db)
    task_set_repo.create(user1_id, 'テストタスクセット', None, [
        {'task_name': 'タスク1', 'description': None, 'days_offset': 0, 'color': '#3b82f6'}
    ])

    # user2のデータを作成
    group2_id = group_repo.create_group(user2_id, '他のグループ')
    task_repo.create_task(
        user_id=user2_id,
        group_id=group2_id,
        task_name='他のタスク',
        work_date='2026-01-21'
    )
    assignee_repo.create(user2_id, '佐藤花子')

    app.config['TEST_USER1_ID'] = user1_id
    app.config['TEST_USER2_ID'] = user2_id
    app.config['TEST_DB'] = db

    yield app

    os.close(db_fd)
    os.unlink(db_path)


@pytest.fixture
def client(app):
    """テスト用HTTPクライアント"""
    return app.test_client()


@pytest.fixture
def auth_client(client, app):
    """認証済みクライアントを作成（testuser）"""
    app_root = app.config.get('APP_ROOT')
    client.post(
        f'/{app_root}/api/auth/login',
        json={'login_id': 'testuser', 'password': 'password123'}
    )
    return client


class TestSystemReset:
    """POST /system/reset のテスト"""

    def test_resets_user_data(self, auth_client, app):
        """ログイン中ユーザーのデータを削除できる"""
        app_root = app.config.get('APP_ROOT')
        
        # リセット前にデータがあることを確認
        tasks_resp = auth_client.get(f'/{app_root}/api/tasks')
        tasks_data = json.loads(tasks_resp.data)
        assert len(tasks_data['data']['tasks']) > 0
        
        groups_resp = auth_client.get(f'/{app_root}/api/task-groups')
        groups_data = json.loads(groups_resp.data)
        assert len(groups_data['data']['groups']) > 0
        
        assignees_resp = auth_client.get(f'/{app_root}/api/assignees')
        assignees_data = json.loads(assignees_resp.data)
        assert len(assignees_data['data']['assignees']) > 0
        
        task_sets_resp = auth_client.get(f'/{app_root}/api/task-sets')
        task_sets_data = json.loads(task_sets_resp.data)
        assert len(task_sets_data['data']['taskSets']) > 0
        
        # リセット実行
        response = auth_client.post(f'/{app_root}/api/system/reset')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] is True
        
        # リセット後にデータがないことを確認
        tasks_resp = auth_client.get(f'/{app_root}/api/tasks')
        tasks_data = json.loads(tasks_resp.data)
        assert len(tasks_data['data']['tasks']) == 0
        
        groups_resp = auth_client.get(f'/{app_root}/api/task-groups')
        groups_data = json.loads(groups_resp.data)
        assert len(groups_data['data']['groups']) == 0
        
        assignees_resp = auth_client.get(f'/{app_root}/api/assignees')
        assignees_data = json.loads(assignees_resp.data)
        assert len(assignees_data['data']['assignees']) == 0
        
        task_sets_resp = auth_client.get(f'/{app_root}/api/task-sets')
        task_sets_data = json.loads(task_sets_resp.data)
        assert len(task_sets_data['data']['taskSets']) == 0

    def test_does_not_reset_other_user_data(self, auth_client, app):
        """他のユーザーのデータは削除しない"""
        app_root = app.config.get('APP_ROOT')
        db = app.config['TEST_DB']
        user2_id = app.config['TEST_USER2_ID']
        
        # リセット実行
        auth_client.post(f'/{app_root}/api/system/reset')
        
        # user2のデータがあることを確認
        group_repo = TaskGroupRepository(db)
        groups = group_repo.find_by_user_id_with_status(user2_id)
        assert len(groups) == 1
        
        task_repo = TaskRepository(db)
        tasks = task_repo.find_by_user_id(user2_id)
        assert len(tasks) == 1
        
        assignee_repo = AssigneeRepository(db)
        assignees = assignee_repo.find_by_user_id(user2_id)
        assert len(assignees) == 1

    def test_returns_401_when_not_authenticated(self, client, app):
        """未認証の場合は401を返す"""
        app_root = app.config.get('APP_ROOT')
        response = client.post(f'/{app_root}/api/system/reset')
        assert response.status_code == 401

    def test_returns_delete_count(self, auth_client, app):
        """削除したデータ数を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(f'/{app_root}/api/system/reset')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'deletedGroups' in data['data']
        assert 'deletedTasks' in data['data']
        assert 'deletedAssignees' in data['data']
        assert 'deletedTaskSets' in data['data']
