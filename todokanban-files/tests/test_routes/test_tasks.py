"""
タスクAPIのテスト

/tasks/* エンドポイントの機能をテストする。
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

    # テスト用グループを作成
    group_repo = TaskGroupRepository(db)
    group_id = group_repo.create_group(user_id, 'テストグループ')

    # テスト用データを設定
    app.config['TEST_DB'] = db
    app.config['TEST_USER_ID'] = user_id
    app.config['TEST_GROUP_ID'] = group_id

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


@pytest.fixture
def test_group_id(app):
    """テスト用グループID"""
    return app.config['TEST_GROUP_ID']


class TestGetTasks:
    """GET /tasks のテスト"""

    def test_get_tasks_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.get('/todokanban/api/tasks')

        assert response.status_code == 401

    def test_get_tasks_empty(self, logged_in_client):
        """タスクがない場合は空リストを返す"""
        response = logged_in_client.get('/todokanban/api/tasks')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['tasks'] == []

    def test_get_tasks_returns_tasks(
        self, logged_in_client, test_db, test_user_id, test_group_id
    ):
        """タスク一覧を取得できる"""
        repo = TaskRepository(test_db)
        repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='タスク1',
            work_date='2026-01-15'
        )
        repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='タスク2',
            work_date='2026-01-16'
        )

        response = logged_in_client.get('/todokanban/api/tasks')

        assert response.status_code == 200
        data = response.get_json()
        assert len(data['data']['tasks']) == 2

    def test_get_tasks_filter_by_status(
        self, logged_in_client, test_db, test_user_id, test_group_id
    ):
        """ステータスでフィルタできる"""
        repo = TaskRepository(test_db)
        repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='未完了',
            work_date='2026-01-15'
        )
        completed_id = repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='完了',
            work_date='2026-01-16'
        )
        repo.complete_task(completed_id, test_user_id)

        # 未完了のみ
        response = logged_in_client.get('/todokanban/api/tasks?status=pending')
        data = response.get_json()
        assert len(data['data']['tasks']) == 1
        assert data['data']['tasks'][0]['taskName'] == '未完了'

        # 完了のみ
        response = logged_in_client.get('/todokanban/api/tasks?status=completed')
        data = response.get_json()
        assert len(data['data']['tasks']) == 1
        assert data['data']['tasks'][0]['taskName'] == '完了'

    def test_get_tasks_filter_by_date_range(
        self, logged_in_client, test_db, test_user_id, test_group_id
    ):
        """日付範囲でフィルタできる"""
        repo = TaskRepository(test_db)
        repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='1月タスク',
            work_date='2026-01-15'
        )
        repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='2月タスク',
            work_date='2026-02-15'
        )

        response = logged_in_client.get(
            '/todokanban/api/tasks?from=2026-01-01&to=2026-01-31'
        )
        data = response.get_json()
        assert len(data['data']['tasks']) == 1
        assert data['data']['tasks'][0]['taskName'] == '1月タスク'


class TestGetTask:
    """GET /tasks/<task_id> のテスト"""

    def test_get_task_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.get('/todokanban/api/tasks/1')

        assert response.status_code == 401

    def test_get_task(self, logged_in_client, test_db, test_user_id, test_group_id):
        """タスクを取得できる"""
        repo = TaskRepository(test_db)
        task_id = repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='テストタスク',
            work_date='2026-01-15',
            description='説明',
            assignee='担当者',
            color='#ED7D31'
        )

        response = logged_in_client.get(f'/todokanban/api/tasks/{task_id}')

        assert response.status_code == 200
        data = response.get_json()
        task = data['data']['task']
        assert task['taskId'] == task_id
        assert task['taskName'] == 'テストタスク'
        assert task['workDate'] == '2026-01-15'
        assert task['description'] == '説明'
        assert task['assignee'] == '担当者'
        assert task['color'] == '#ED7D31'

    def test_get_task_not_found(self, logged_in_client):
        """存在しないタスクは404エラー"""
        response = logged_in_client.get('/todokanban/api/tasks/9999')

        assert response.status_code == 404


class TestCreateTask:
    """POST /tasks のテスト"""

    def test_create_task_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.post('/todokanban/api/tasks', json={
            'groupId': 1,
            'taskName': 'テスト',
            'workDate': '2026-01-15'
        })

        assert response.status_code == 401

    def test_create_task(self, logged_in_client, test_db, test_user_id, test_group_id):
        """タスクを作成できる"""
        response = logged_in_client.post('/todokanban/api/tasks', json={
            'groupId': test_group_id,
            'taskName': '新規タスク',
            'workDate': '2026-01-15',
            'description': '説明',
            'assignee': '担当者',
            'color': '#3b82f6'
        })

        assert response.status_code == 201
        data = response.get_json()
        assert data['success'] is True
        assert 'taskId' in data['data']

        # 作成されたことを確認
        repo = TaskRepository(test_db)
        task = repo.find_by_id(data['data']['taskId'])
        assert task['task_name'] == '新規タスク'

    def test_create_task_validation_error(self, logged_in_client, test_group_id):
        """必須項目がない場合は400エラー"""
        # タスク名なし
        response = logged_in_client.post('/todokanban/api/tasks', json={
            'groupId': test_group_id,
            'workDate': '2026-01-15'
        })
        assert response.status_code == 400

        # 作業日なし
        response = logged_in_client.post('/todokanban/api/tasks', json={
            'groupId': test_group_id,
            'taskName': 'タスク'
        })
        assert response.status_code == 400

        # グループIDなし
        response = logged_in_client.post('/todokanban/api/tasks', json={
            'taskName': 'タスク',
            'workDate': '2026-01-15'
        })
        assert response.status_code == 400


class TestUpdateTask:
    """PUT /tasks/<task_id> のテスト"""

    def test_update_task_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.put('/todokanban/api/tasks/1', json={
            'taskName': '更新',
            'workDate': '2026-01-20'
        })

        assert response.status_code == 401

    def test_update_task(self, logged_in_client, test_db, test_user_id, test_group_id):
        """タスクを更新できる"""
        repo = TaskRepository(test_db)
        task_id = repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='旧タスク名',
            work_date='2026-01-15'
        )

        response = logged_in_client.put(f'/todokanban/api/tasks/{task_id}', json={
            'taskName': '新タスク名',
            'workDate': '2026-01-20',
            'description': '更新された説明',
            'assignee': '新担当者',
            'color': '#10b981'
        })

        assert response.status_code == 200

        task = repo.find_by_id(task_id)
        assert task['task_name'] == '新タスク名'
        assert task['work_date'] == '2026-01-20'
        assert task['description'] == '更新された説明'

    def test_update_task_status(
        self, logged_in_client, test_db, test_user_id, test_group_id
    ):
        """タスクのステータスを更新できる"""
        repo = TaskRepository(test_db)
        task_id = repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='テスト',
            work_date='2026-01-15'
        )

        # 完了に変更
        response = logged_in_client.put(f'/todokanban/api/tasks/{task_id}', json={
            'taskName': 'テスト',
            'workDate': '2026-01-15',
            'status': 'completed'
        })

        assert response.status_code == 200
        task = repo.find_by_id(task_id)
        assert task['status'] == 'completed'
        assert task['completed_date'] is not None

        # 未完了に戻す
        response = logged_in_client.put(f'/todokanban/api/tasks/{task_id}', json={
            'taskName': 'テスト',
            'workDate': '2026-01-15',
            'status': 'pending'
        })

        assert response.status_code == 200
        task = repo.find_by_id(task_id)
        assert task['status'] == 'pending'
        assert task['completed_date'] is None

    def test_update_task_with_custom_completed_date(
        self, logged_in_client, test_db, test_user_id, test_group_id
    ):
        """完了日を手動で設定できる"""
        repo = TaskRepository(test_db)
        task_id = repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='テスト',
            work_date='2026-01-15'
        )

        # 完了に変更し、完了日を手動で指定
        response = logged_in_client.put(f'/todokanban/api/tasks/{task_id}', json={
            'taskName': 'テスト',
            'workDate': '2026-01-15',
            'status': 'completed',
            'completedDate': '2026-01-20'
        })

        assert response.status_code == 200
        task = repo.find_by_id(task_id)
        assert task['status'] == 'completed'
        assert task['completed_date'] == '2026-01-20'

    def test_update_task_not_found(self, logged_in_client):
        """存在しないタスクの更新は404エラー"""
        response = logged_in_client.put('/todokanban/api/tasks/9999', json={
            'taskName': '更新',
            'workDate': '2026-01-20'
        })

        assert response.status_code == 404


class TestDeleteTask:
    """DELETE /tasks/<task_id> のテスト"""

    def test_delete_task_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.delete('/todokanban/api/tasks/1')

        assert response.status_code == 401

    def test_delete_task(self, logged_in_client, test_db, test_user_id, test_group_id):
        """タスクを削除できる"""
        repo = TaskRepository(test_db)
        task_id = repo.create_task(
            user_id=test_user_id,
            group_id=test_group_id,
            task_name='削除対象',
            work_date='2026-01-15'
        )

        response = logged_in_client.delete(f'/todokanban/api/tasks/{task_id}')

        assert response.status_code == 200

        task = repo.find_by_id(task_id)
        assert task is None

    def test_delete_task_not_found(self, logged_in_client):
        """存在しないタスクの削除は404エラー"""
        response = logged_in_client.delete('/todokanban/api/tasks/9999')

        assert response.status_code == 404


class TestBatchCreateTasks:
    """POST /tasks/batch のテスト"""

    def test_batch_create_requires_login(self, client):
        """未ログインでは401エラー"""
        response = client.post('/todokanban/api/tasks/batch', json={
            'groupName': 'グループ',
            'tasks': []
        })

        assert response.status_code == 401

    def test_batch_create_tasks(self, logged_in_client, test_db, test_user_id):
        """タスクを一括作成できる"""
        response = logged_in_client.post('/todokanban/api/tasks/batch', json={
            'groupName': '新規グループ',
            'tasks': [
                {
                    'taskName': 'タスク1',
                    'workDate': '2026-01-15',
                    'description': '',
                    'assignee': '',
                    'color': '#5B9BD5'
                },
                {
                    'taskName': 'タスク2',
                    'workDate': '2026-01-16',
                    'description': '説明2',
                    'assignee': '担当者',
                    'color': '#ED7D31'
                }
            ]
        })

        assert response.status_code == 201
        data = response.get_json()
        assert data['success'] is True
        assert 'groupId' in data['data']
        assert data['data']['createdTaskCount'] == 2

        # グループが作成されたことを確認
        group_repo = TaskGroupRepository(test_db)
        groups = group_repo.find_by_user_id(test_user_id)
        group_names = [g['group_name'] for g in groups]
        assert '新規グループ' in group_names

    def test_batch_create_validation_error(self, logged_in_client):
        """タスク名が空の場合は400エラー"""
        response = logged_in_client.post('/todokanban/api/tasks/batch', json={
            'groupName': 'グループ',
            'tasks': [
                {
                    'taskName': '',  # 空のタスク名
                    'workDate': '2026-01-15'
                }
            ]
        })

        assert response.status_code == 400

    def test_batch_create_empty_tasks(self, logged_in_client):
        """タスクが空の場合は400エラー"""
        response = logged_in_client.post('/todokanban/api/tasks/batch', json={
            'groupName': 'グループ',
            'tasks': []
        })

        assert response.status_code == 400


class TestTaskOwnership:
    """タスク所有権のテスト"""

    def test_cannot_get_other_users_task(
        self, logged_in_client, test_db
    ):
        """他ユーザーのタスクは取得できない"""
        # 別ユーザーを作成
        user_repo = UserRepository(test_db)
        other_user_id = user_repo.create_user(
            login_id='otheruser',
            display_name='別ユーザー',
            password='password',
            role='user'
        )

        # 別ユーザーのグループとタスクを作成
        group_repo = TaskGroupRepository(test_db)
        other_group_id = group_repo.create_group(other_user_id, '他人のグループ')

        task_repo = TaskRepository(test_db)
        task_id = task_repo.create_task(
            user_id=other_user_id,
            group_id=other_group_id,
            task_name='他人のタスク',
            work_date='2026-01-15'
        )

        response = logged_in_client.get(f'/todokanban/api/tasks/{task_id}')

        assert response.status_code == 404

    def test_cannot_update_other_users_task(
        self, logged_in_client, test_db
    ):
        """他ユーザーのタスクは更新できない"""
        user_repo = UserRepository(test_db)
        other_user_id = user_repo.create_user(
            login_id='otheruser2',
            display_name='別ユーザー2',
            password='password',
            role='user'
        )

        group_repo = TaskGroupRepository(test_db)
        other_group_id = group_repo.create_group(other_user_id, '他人のグループ')

        task_repo = TaskRepository(test_db)
        task_id = task_repo.create_task(
            user_id=other_user_id,
            group_id=other_group_id,
            task_name='他人のタスク',
            work_date='2026-01-15'
        )

        response = logged_in_client.put(
            f'/todokanban/api/tasks/{task_id}',
            json={
                'taskName': '変更後',
                'workDate': '2026-01-20'
            }
        )

        assert response.status_code == 404

    def test_cannot_delete_other_users_task(
        self, logged_in_client, test_db
    ):
        """他ユーザーのタスクは削除できない"""
        user_repo = UserRepository(test_db)
        other_user_id = user_repo.create_user(
            login_id='otheruser3',
            display_name='別ユーザー3',
            password='password',
            role='user'
        )

        group_repo = TaskGroupRepository(test_db)
        other_group_id = group_repo.create_group(other_user_id, '他人のグループ')

        task_repo = TaskRepository(test_db)
        task_id = task_repo.create_task(
            user_id=other_user_id,
            group_id=other_group_id,
            task_name='他人のタスク',
            work_date='2026-01-15'
        )

        response = logged_in_client.delete(f'/todokanban/api/tasks/{task_id}')

        assert response.status_code == 404

        # タスクはまだ存在
        task = task_repo.find_by_id(task_id)
        assert task is not None
