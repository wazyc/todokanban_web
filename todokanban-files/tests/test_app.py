"""
TODO Kanban Web アプリケーション基本テスト

アプリケーションの起動と基本エンドポイントのテスト。
"""

import pytest


class TestAppCreation:
    """アプリケーション作成のテスト"""

    def test_app_creation(self, app):
        """アプリケーションが正常に作成されること"""
        assert app is not None

    def test_app_testing_mode(self, app):
        """テストモードで起動していること"""
        assert app.config['TESTING'] is True


class TestHealthCheck:
    """ヘルスチェックエンドポイントのテスト"""

    def test_health_check_success(self, client):
        """
        ヘルスチェックが正常に応答すること

        期待結果:
        - ステータスコード: 200
        - success: True
        - status: 'healthy'
        """
        response = client.get('/todokanban/api/health')

        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert data['data']['status'] == 'healthy'
        assert 'version' in data['data']

    def test_health_check_response_format(self, client):
        """ヘルスチェックのレスポンス形式が正しいこと"""
        response = client.get('/todokanban/api/health')
        data = response.get_json()

        # 必須フィールドの確認
        assert 'success' in data
        assert 'data' in data


class TestRootEndpoint:
    """ルートエンドポイントのテスト"""

    def test_root_endpoint_redirects_when_not_authenticated(self, client):
        """
        未認証でルートエンドポイントにアクセスするとログイン画面にリダイレクトされる

        期待結果:
        - ステータスコード: 302
        - ログイン画面にリダイレクト
        """
        response = client.get('/todokanban/')

        assert response.status_code == 302
        assert '/todokanban/login' in response.location

    def test_root_endpoint_accessible_when_authenticated(self, client):
        """
        認証済みでルートエンドポイントにアクセスできる
        （一般ユーザーでテスト、管理者は管理者画面にリダイレクトされる）

        期待結果:
        - ステータスコード: 200
        """
        with client.session_transaction() as sess:
            sess['user_id'] = 2
            sess['login_id'] = 'testuser'
            sess['display_name'] = 'テストユーザー'
            sess['role'] = 'user'

        response = client.get('/todokanban/')

        assert response.status_code == 200


class TestErrorHandling:
    """エラーハンドリングのテスト"""

    def test_404_not_found(self, client):
        """
        存在しないエンドポイントで404が返ること

        期待結果:
        - ステータスコード: 404
        - success: False
        - error.code: 'NOT_FOUND'
        """
        response = client.get('/todokanban/api/nonexistent')

        assert response.status_code == 404
        data = response.get_json()
        assert data['success'] is False
        assert data['error']['code'] == 'NOT_FOUND'
