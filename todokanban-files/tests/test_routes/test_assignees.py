"""
担当者マスタAPIのテスト

担当者マスタのCRUD APIをテストする。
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
    
    # ログイン（URLは /api/auth/login、フィールドはスネークケース）
    client.post(
        f'/{app_root}/api/auth/login',
        json={'login_id': 'testuser', 'password': 'password123'}
    )
    
    return client


class TestGetAssignees:
    """GET /assignees のテスト"""

    def test_returns_empty_list_when_no_assignees(self, auth_client, app):
        """担当者が登録されていない場合は空リストを返す"""
        app_root = app.config.get('APP_ROOT')
        response = auth_client.get(f'/{app_root}/api/assignees')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] is True
        assert data['data']['assignees'] == []

    def test_returns_assignees_list(self, auth_client, app):
        """担当者一覧を返す"""
        app_root = app.config.get('APP_ROOT')
        
        # 担当者を作成
        auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '佐藤花子'}
        )
        
        response = auth_client.get(f'/{app_root}/api/assignees')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] is True
        assert len(data['data']['assignees']) == 2
        
        names = [a['assigneeName'] for a in data['data']['assignees']]
        assert '山田太郎' in names
        assert '佐藤花子' in names

    def test_returns_401_when_not_authenticated(self, client, app):
        """未認証の場合は401を返す"""
        app_root = app.config.get('APP_ROOT')
        response = client.get(f'/{app_root}/api/assignees')
        
        assert response.status_code == 401


class TestCreateAssignee:
    """POST /assignees のテスト"""

    def test_creates_assignee(self, auth_client, app):
        """担当者を作成できる"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        
        assert response.status_code == 201
        data = json.loads(response.data)
        assert data['success'] is True
        assert 'assigneeId' in data['data']
        assert data['data']['assigneeId'] > 0

    def test_returns_400_when_name_missing(self, auth_client, app):
        """担当者名がない場合は400を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(
            f'/{app_root}/api/assignees',
            json={}
        )
        
        assert response.status_code == 400

    def test_returns_400_when_name_empty(self, auth_client, app):
        """担当者名が空の場合は400を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': ''}
        )
        
        assert response.status_code == 400

    def test_returns_409_when_duplicate_name(self, auth_client, app):
        """同名の担当者が存在する場合は409を返す"""
        app_root = app.config.get('APP_ROOT')
        
        # 1回目の作成
        auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        
        # 2回目の作成（重複）
        response = auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        
        assert response.status_code == 409

    def test_returns_401_when_not_authenticated(self, client, app):
        """未認証の場合は401を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        
        assert response.status_code == 401


class TestUpdateAssignee:
    """PUT /assignees/{assigneeId} のテスト"""

    def test_updates_assignee(self, auth_client, app):
        """担当者を更新できる"""
        app_root = app.config.get('APP_ROOT')
        
        # 担当者を作成
        create_resp = auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        assignee_id = json.loads(create_resp.data)['data']['assigneeId']
        
        # 更新
        response = auth_client.put(
            f'/{app_root}/api/assignees/{assignee_id}',
            json={'assigneeName': '山田花子'}
        )
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] is True

    def test_returns_400_when_name_missing(self, auth_client, app):
        """担当者名がない場合は400を返す"""
        app_root = app.config.get('APP_ROOT')
        
        # 担当者を作成
        create_resp = auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        assignee_id = json.loads(create_resp.data)['data']['assigneeId']
        
        response = auth_client.put(
            f'/{app_root}/api/assignees/{assignee_id}',
            json={}
        )
        
        assert response.status_code == 400

    def test_returns_404_when_not_exists(self, auth_client, app):
        """担当者が存在しない場合は404を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.put(
            f'/{app_root}/api/assignees/99999',
            json={'assigneeName': '山田花子'}
        )
        
        assert response.status_code == 404

    def test_returns_409_when_duplicate_name(self, auth_client, app):
        """更新後の名前が既存と重複する場合は409を返す"""
        app_root = app.config.get('APP_ROOT')
        
        # 担当者を2人作成
        auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        create_resp2 = auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '佐藤花子'}
        )
        assignee_id2 = json.loads(create_resp2.data)['data']['assigneeId']
        
        # 2人目の名前を1人目と同じにしようとする
        response = auth_client.put(
            f'/{app_root}/api/assignees/{assignee_id2}',
            json={'assigneeName': '山田太郎'}
        )
        
        assert response.status_code == 409

    def test_returns_401_when_not_authenticated(self, client, app):
        """未認証の場合は401を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = client.put(
            f'/{app_root}/api/assignees/1',
            json={'assigneeName': '山田花子'}
        )
        
        assert response.status_code == 401


class TestDeleteAssignee:
    """DELETE /assignees/{assigneeId} のテスト"""

    def test_deletes_assignee(self, auth_client, app):
        """担当者を削除できる"""
        app_root = app.config.get('APP_ROOT')
        
        # 担当者を作成
        create_resp = auth_client.post(
            f'/{app_root}/api/assignees',
            json={'assigneeName': '山田太郎'}
        )
        assignee_id = json.loads(create_resp.data)['data']['assigneeId']
        
        # 削除
        response = auth_client.delete(f'/{app_root}/api/assignees/{assignee_id}')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['success'] is True
        
        # 一覧から消えていることを確認
        list_resp = auth_client.get(f'/{app_root}/api/assignees')
        list_data = json.loads(list_resp.data)
        assert len(list_data['data']['assignees']) == 0

    def test_returns_404_when_not_exists(self, auth_client, app):
        """担当者が存在しない場合は404を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = auth_client.delete(f'/{app_root}/api/assignees/99999')
        
        assert response.status_code == 404

    def test_returns_401_when_not_authenticated(self, client, app):
        """未認証の場合は401を返す"""
        app_root = app.config.get('APP_ROOT')
        
        response = client.delete(f'/{app_root}/api/assignees/1')
        
        assert response.status_code == 401
