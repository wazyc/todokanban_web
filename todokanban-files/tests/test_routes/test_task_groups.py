"""
タスクグループAPIのテスト

/task-groups/* エンドポイントの機能をテストする。
"""

import os
import tempfile
import pytest

from app import create_app
from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database
from app.repositories.user_repository import UserRepository
from app.repositories.task_group_repository import TaskGroupRepository
from app.repositories.task_repository import TaskRepository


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
    user_id = user_repo.create_user(
        login_id='testuser',
        display_name='テストユーザー',
        password='password',
        role='user'
    )

    # テスト用データを設定
    app.config['TEST_DB'] = db
    app.config['TEST_USER_ID'] = user_id

    yield app

    os.close(db_fd)
    os.unlink(db_path)


@pytest.fixture
def client(app):
    """テスト用HTTPクライアント"""
    return app.test_client()


@pytest.fixture
def logged_in_client(client):
    """ログイン済みテスト用HTTPクライアント"""
    client.post('/todokanban/api/auth/login', json={
        'login_id': 'testuser',
        'password': 'password'
    })
    return client


@pytest.fixture
def test_db(app):
    """テスト用データベース接続"""
    return app.config['TEST_DB']


@pytest.fixture
def test_user_id(app):
    """テスト用ユーザーID"""
    return app.config['TEST_USER_ID']


class TestGetTaskGroups:
    """GET /task-groups のテスト"""

    def test_get_task_groups_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.get('/todokanban/api/task-groups')

        assert response.status_code == 401

    def test_get_task_groups_empty(self, logged_in_client):
        """グループがない場合は空リストを返す"""
        response = logged_in_client.get('/todokanban/api/task-groups')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['groups'] == []

    def test_get_task_groups_returns_groups(
        self, logged_in_client, test_db, test_user_id
    ):
        """グループ一覧を取得できる"""
        # グループを作成
        repo = TaskGroupRepository(test_db)
        repo.create_group(test_user_id, 'グループ1')
        repo.create_group(test_user_id, 'グループ2')

        response = logged_in_client.get('/todokanban/api/task-groups')

        assert response.status_code == 200
        data = response.get_json()
        assert len(data['data']['groups']) == 2

    def test_get_task_groups_with_status(
        self, logged_in_client, test_db, test_user_id
    ):
        """ステータス情報付きでグループを取得できる"""
        # グループを作成
        repo = TaskGroupRepository(test_db)
        group_id = repo.create_group(test_user_id, 'テストグループ')

        # タスクを追加
        task_repo = TaskRepository(test_db)
        task_repo.create_task(
            user_id=test_user_id,
            group_id=group_id,
            task_name='テストタスク',
            work_date='2026-01-15'
        )

        response = logged_in_client.get('/todokanban/api/task-groups')

        assert response.status_code == 200
        data = response.get_json()
        group = data['data']['groups'][0]
        assert group['totalTasks'] == 1
        assert group['completedTasks'] == 0
        assert group['groupStatus'] == 'pending'


class TestUpdateTaskGroup:
    """PUT /task-groups/<group_id> のテスト"""

    def test_update_task_group_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.put('/todokanban/api/task-groups/1', json={
            'groupName': '新グループ名'
        })

        assert response.status_code == 401

    def test_update_task_group_name(
        self, logged_in_client, test_db, test_user_id
    ):
        """グループ名を更新できる"""
        repo = TaskGroupRepository(test_db)
        group_id = repo.create_group(test_user_id, '旧グループ名')

        response = logged_in_client.put(
            f'/todokanban/api/task-groups/{group_id}',
            json={'groupName': '新グループ名'}
        )

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True

        # 更新されたことを確認
        group = repo.find_by_id(group_id)
        assert group['group_name'] == '新グループ名'

    def test_update_task_group_not_found(self, logged_in_client):
        """存在しないグループの更新は404エラー"""
        response = logged_in_client.put(
            '/todokanban/api/task-groups/9999',
            json={'groupName': '新グループ名'}
        )

        assert response.status_code == 404

    def test_update_task_group_validation_error(
        self, logged_in_client, test_db, test_user_id
    ):
        """グループ名なしでは400エラー"""
        repo = TaskGroupRepository(test_db)
        group_id = repo.create_group(test_user_id, 'テストグループ')

        response = logged_in_client.put(
            f'/todokanban/api/task-groups/{group_id}',
            json={}
        )

        assert response.status_code == 400


class TestDeleteTaskGroup:
    """DELETE /task-groups/<group_id> のテスト"""

    def test_delete_task_group_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.delete('/todokanban/api/task-groups/1')

        assert response.status_code == 401

    def test_delete_task_group(
        self, logged_in_client, test_db, test_user_id
    ):
        """グループを削除できる"""
        repo = TaskGroupRepository(test_db)
        group_id = repo.create_group(test_user_id, '削除対象')

        response = logged_in_client.delete(
            f'/todokanban/api/task-groups/{group_id}'
        )

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True

        # 削除されたことを確認
        group = repo.find_by_id(group_id)
        assert group is None

    def test_delete_task_group_not_found(self, logged_in_client):
        """存在しないグループの削除は404エラー"""
        response = logged_in_client.delete(
            '/todokanban/api/task-groups/9999'
        )

        assert response.status_code == 404

    def test_delete_task_group_cascades_tasks(
        self, logged_in_client, test_db, test_user_id
    ):
        """グループ削除時にタスクもカスケード削除される"""
        group_repo = TaskGroupRepository(test_db)
        task_repo = TaskRepository(test_db)

        group_id = group_repo.create_group(test_user_id, 'グループ')
        task_id = task_repo.create_task(
            user_id=test_user_id,
            group_id=group_id,
            task_name='タスク',
            work_date='2026-01-15'
        )

        # グループを削除
        logged_in_client.delete(f'/todokanban/api/task-groups/{group_id}')

        # タスクも削除されている
        task = task_repo.find_by_id(task_id)
        assert task is None


class TestTaskGroupOwnership:
    """グループ所有権のテスト"""

    def test_cannot_update_other_users_group(
        self, logged_in_client, test_db
    ):
        """他ユーザーのグループは更新できない"""
        # 別ユーザーを作成
        user_repo = UserRepository(test_db)
        other_user_id = user_repo.create_user(
            login_id='otheruser',
            display_name='別ユーザー',
            password='password',
            role='user'
        )

        # 別ユーザーのグループを作成
        group_repo = TaskGroupRepository(test_db)
        group_id = group_repo.create_group(other_user_id, '他人のグループ')

        # ログイン中ユーザーで更新を試みる
        response = logged_in_client.put(
            f'/todokanban/api/task-groups/{group_id}',
            json={'groupName': '変更後'}
        )

        assert response.status_code == 404

    def test_cannot_delete_other_users_group(
        self, logged_in_client, test_db
    ):
        """他ユーザーのグループは削除できない"""
        # 別ユーザーを作成
        user_repo = UserRepository(test_db)
        other_user_id = user_repo.create_user(
            login_id='otheruser2',
            display_name='別ユーザー2',
            password='password',
            role='user'
        )

        # 別ユーザーのグループを作成
        group_repo = TaskGroupRepository(test_db)
        group_id = group_repo.create_group(other_user_id, '他人のグループ')

        # ログイン中ユーザーで削除を試みる
        response = logged_in_client.delete(
            f'/todokanban/api/task-groups/{group_id}'
        )

        assert response.status_code == 404

        # グループはまだ存在する
        group = group_repo.find_by_id(group_id)
        assert group is not None
