"""
タスクセットAPIのテスト

タスクセットのCRUD APIとapply機能をテストする。
"""

import os
import tempfile
import json
import pytest

from app import create_app
from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.user_repository import UserRepository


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
    user_repo.create_user(
        login_id='testuser',
        display_name='テストユーザー',
        password='password123',
        role='user'
    )

    yield app

    os.close(db_fd)
    os.unlink(db_path)


@pytest.fixture
def client(app):
    """テスト用HTTPクライアント"""
    return app.test_client()


@pytest.fixture
def auth_client(client, app):
    """認証済みクライアントを作成"""
    app_root = app.config.get('APP_ROOT')
    client.post(
        f'/{app_root}/api/auth/login',
        json={'login_id': 'testuser', 'password': 'password123'}
    )
    return client


class TestGetTaskSets:
    """GET /task-sets のテスト"""

    def test_returns_empty_list_when_no_task_sets(self, auth_client, app):
        """タスクセットが登録されていない場合は空リストを返す"""
        app_root = app.config.get('APP_ROOT')
        response = auth_client.get(f'/{app_root}/api/task-sets')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] is True
        assert data['data']['taskSets'] == []

    def test_returns_task_sets_list(self, auth_client, app):
        """タスクセット一覧を返す"""
        app_root = app.config.get('APP_ROOT')
        
        # タスクセットを作成
        auth_client.post(
            f'/{app_root}/api/task-sets',
            json={
                'taskSetName': 'タスクセット1',
                'description': '説明1',
                'items': []
            }
        )
        
        response = auth_client.get(f'/{app_root}/api/task-sets')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] is True
        assert len(data['data']['taskSets']) == 1
        assert data['data']['taskSets'][0]['taskSetName'] == 'タスクセット1'

    def test_returns_401_when_not_authenticated(self, client, app):
        """未認証の場合は401を返す"""
        app_root = app.config.get('APP_ROOT')
        response = client.get(f'/{app_root}/api/task-sets')
        assert response.status_code == 401


class TestGetTaskSet:
    """GET /task-sets/{taskSetId} のテスト"""

    def test_returns_task_set_with_items(self, auth_client, app):
        """タスクセットと明細を返す"""
        app_root = app.config.get('APP_ROOT')
        
        # タスクセットを作成
        create_resp = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={
                'taskSetName': 'タスクセット',
                'description': '説明',
                'items': [
                    {'taskName': 'タスク1', 'description': '説明1', 'daysOffset': 0, 'color': '#3b82f6'},
                    {'taskName': 'タスク2', 'description': None, 'daysOffset': 1, 'color': '#10b981'},
                ]
            }
        )
        task_set_id = json.loads(create_resp.data)['data']['taskSetId']
        
        response = auth_client.get(f'/{app_root}/api/task-sets/{task_set_id}')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] is True
        assert data['data']['taskSet']['taskSetName'] == 'タスクセット'
        assert len(data['data']['taskSet']['items']) == 2

    def test_returns_404_when_not_exists(self, auth_client, app):
        """タスクセットが存在しない場合は404を返す"""
        app_root = app.config.get('APP_ROOT')
        response = auth_client.get(f'/{app_root}/api/task-sets/99999')
        assert response.status_code == 404


class TestCreateTaskSet:
    """POST /task-sets のテスト"""

    def test_creates_task_set_with_items(self, auth_client, app):
        """タスクセットと明細を作成できる"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={
                'taskSetName': 'タスクセット',
                'description': '説明',
                'items': [
                    {'taskName': 'タスク1', 'description': '説明1', 'daysOffset': 0, 'color': '#3b82f6'},
                ]
            }
        )
        
        assert response.status_code == 201
        data = json.loads(response.data)
        assert data['success'] is True
        assert 'taskSetId' in data['data']

    def test_creates_task_set_without_items(self, auth_client, app):
        """明細なしでタスクセットを作成できる"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={
                'taskSetName': 'タスクセット',
                'items': []
            }
        )
        
        assert response.status_code == 201

    def test_returns_400_when_name_missing(self, auth_client, app):
        """タスクセット名がない場合は400を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={'items': []}
        )
        
        assert response.status_code == 400

    def test_returns_400_when_item_task_name_missing(self, auth_client, app):
        """明細のタスク名がない場合は400を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={
                'taskSetName': 'タスクセット',
                'items': [
                    {'daysOffset': 0, 'color': '#3b82f6'}
                ]
            }
        )
        
        assert response.status_code == 400


class TestUpdateTaskSet:
    """PUT /task-sets/{taskSetId} のテスト"""

    def test_updates_task_set(self, auth_client, app):
        """タスクセットを更新できる"""
        app_root = app.config.get('APP_ROOT')
        
        # タスクセットを作成
        create_resp = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={'taskSetName': '旧名前', 'items': []}
        )
        task_set_id = json.loads(create_resp.data)['data']['taskSetId']
        
        # 更新
        response = auth_client.put(
            f'/{app_root}/api/task-sets/{task_set_id}',
            json={
                'taskSetName': '新名前',
                'description': '新説明',
                'items': [
                    {'taskName': '新タスク', 'daysOffset': 1, 'color': '#3b82f6'}
                ]
            }
        )
        
        assert response.status_code == 200
        
        # 確認
        get_resp = auth_client.get(f'/{app_root}/api/task-sets/{task_set_id}')
        get_data = json.loads(get_resp.data)
        assert get_data['data']['taskSet']['taskSetName'] == '新名前'
        assert len(get_data['data']['taskSet']['items']) == 1

    def test_returns_404_when_not_exists(self, auth_client, app):
        """タスクセットが存在しない場合は404を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.put(
            f'/{app_root}/api/task-sets/99999',
            json={'taskSetName': '名前', 'items': []}
        )
        
        assert response.status_code == 404


class TestDeleteTaskSet:
    """DELETE /task-sets/{taskSetId} のテスト"""

    def test_deletes_task_set(self, auth_client, app):
        """タスクセットを削除できる"""
        app_root = app.config.get('APP_ROOT')
        
        # タスクセットを作成
        create_resp = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={'taskSetName': 'タスクセット', 'items': []}
        )
        task_set_id = json.loads(create_resp.data)['data']['taskSetId']
        
        # 削除
        response = auth_client.delete(f'/{app_root}/api/task-sets/{task_set_id}')
        
        assert response.status_code == 200
        
        # 存在しないことを確認
        get_resp = auth_client.get(f'/{app_root}/api/task-sets/{task_set_id}')
        assert get_resp.status_code == 404

    def test_returns_404_when_not_exists(self, auth_client, app):
        """タスクセットが存在しない場合は404を返す"""
        app_root = app.config.get('APP_ROOT')
        response = auth_client.delete(f'/{app_root}/api/task-sets/99999')
        assert response.status_code == 404


class TestApplyTaskSet:
    """POST /task-sets/{taskSetId}/apply のテスト"""

    def test_applies_task_set(self, auth_client, app):
        """タスクセットを適用してタスクを作成できる"""
        app_root = app.config.get('APP_ROOT')
        
        # タスクセットを作成
        create_resp = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={
                'taskSetName': 'タスクセット',
                'items': [
                    {'taskName': 'タスク1', 'daysOffset': 0, 'color': '#3b82f6'},
                    {'taskName': 'タスク2', 'daysOffset': 1, 'color': '#10b981'},
                ]
            }
        )
        task_set_id = json.loads(create_resp.data)['data']['taskSetId']
        
        # 適用
        response = auth_client.post(
            f'/{app_root}/api/task-sets/{task_set_id}/apply',
            json={
                'baseDate': '2026-01-20',
                'groupName': 'テストグループ'
            }
        )
        
        assert response.status_code == 201
        data = json.loads(response.data)
        assert data['success'] is True
        assert 'groupId' in data['data']
        assert data['data']['createdTaskCount'] == 2

    def test_applies_with_business_day_calculation(self, auth_client, app):
        """営業日計算を使ってタスクを作成する"""
        app_root = app.config.get('APP_ROOT')
        
        # 金曜日から+1営業日は月曜日になる
        create_resp = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={
                'taskSetName': 'タスクセット',
                'items': [
                    {'taskName': 'タスク1', 'daysOffset': 0, 'color': '#3b82f6'},  # 2026-01-23（金）
                    {'taskName': 'タスク2', 'daysOffset': 1, 'color': '#10b981'},  # 2026-01-26（月）
                ]
            }
        )
        task_set_id = json.loads(create_resp.data)['data']['taskSetId']
        
        response = auth_client.post(
            f'/{app_root}/api/task-sets/{task_set_id}/apply',
            json={
                'baseDate': '2026-01-23',  # 金曜日
                'groupName': 'テストグループ'
            }
        )
        
        assert response.status_code == 201
        group_id = json.loads(response.data)['data']['groupId']
        
        # タスクを取得して日付を確認
        tasks_resp = auth_client.get(f'/{app_root}/api/tasks')
        tasks_data = json.loads(tasks_resp.data)
        tasks = [t for t in tasks_data['data']['tasks'] if t['groupId'] == group_id]
        
        assert len(tasks) == 2
        work_dates = sorted([t['workDate'] for t in tasks])
        assert work_dates == ['2026-01-23', '2026-01-26']

    def test_returns_404_when_task_set_not_exists(self, auth_client, app):
        """タスクセットが存在しない場合は404を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(
            f'/{app_root}/api/task-sets/99999/apply',
            json={'baseDate': '2026-01-20', 'groupName': 'グループ'}
        )
        
        assert response.status_code == 404

    def test_returns_400_when_base_date_missing(self, auth_client, app):
        """基準日がない場合は400を返す"""
        app_root = app.config.get('APP_ROOT')
        
        create_resp = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={'taskSetName': 'タスクセット', 'items': []}
        )
        task_set_id = json.loads(create_resp.data)['data']['taskSetId']
        
        response = auth_client.post(
            f'/{app_root}/api/task-sets/{task_set_id}/apply',
            json={'groupName': 'グループ'}
        )
        
        assert response.status_code == 400

    def test_uses_task_set_name_as_default_group_name(self, auth_client, app):
        """グループ名が指定されていない場合はタスクセット名を使用"""
        app_root = app.config.get('APP_ROOT')
        
        create_resp = auth_client.post(
            f'/{app_root}/api/task-sets',
            json={
                'taskSetName': 'デフォルトグループ名',
                'items': [
                    {'taskName': 'タスク', 'daysOffset': 0, 'color': '#3b82f6'}
                ]
            }
        )
        task_set_id = json.loads(create_resp.data)['data']['taskSetId']
        
        response = auth_client.post(
            f'/{app_root}/api/task-sets/{task_set_id}/apply',
            json={'baseDate': '2026-01-20'}
        )
        
        assert response.status_code == 201
        
        # グループ名を確認
        groups_resp = auth_client.get(f'/{app_root}/api/task-groups')
        groups_data = json.loads(groups_resp.data)
        assert len(groups_data['data']['groups']) == 1
        assert groups_data['data']['groups'][0]['groupName'] == 'デフォルトグループ名'
