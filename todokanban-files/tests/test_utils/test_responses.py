"""
共通レスポンス形式のテスト

responses.pyの各関数をテストする。
"""

import pytest
from flask import Flask

from app.utils.responses import (
    success_response,
    error_response,
    paginated_response
)


@pytest.fixture
def app():
    """テスト用Flaskアプリケーション"""
    app = Flask(__name__)
    app.config['TESTING'] = True
    return app


class TestSuccessResponse:
    """success_response関数のテスト"""

    def test_success_response_with_data(self, app):
        """データ付きの成功レスポンスを作成できる"""
        with app.app_context():
            response = success_response({'key': 'value'})
            json_data = response.get_json()

            assert json_data['success'] is True
            assert json_data['data'] == {'key': 'value'}

    def test_success_response_with_empty_data(self, app):
        """空データでの成功レスポンスを作成できる"""
        with app.app_context():
            response = success_response({})
            json_data = response.get_json()

            assert json_data['success'] is True
            assert json_data['data'] == {}

    def test_success_response_with_list_data(self, app):
        """リストデータでの成功レスポンスを作成できる"""
        with app.app_context():
            tasks = [{'id': 1}, {'id': 2}]
            response = success_response({'tasks': tasks})
            json_data = response.get_json()

            assert json_data['success'] is True
            assert json_data['data']['tasks'] == tasks

    def test_success_response_default_status_code(self, app):
        """デフォルトのステータスコードは200"""
        with app.app_context():
            response = success_response({'key': 'value'})

            # Responseオブジェクトの場合
            assert response.status_code == 200

    def test_success_response_custom_status_code(self, app):
        """カスタムステータスコードを指定できる"""
        with app.app_context():
            response = success_response({'id': 1}, status_code=201)

            assert response.status_code == 201


class TestErrorResponse:
    """error_response関数のテスト"""

    def test_error_response_basic(self, app):
        """基本的なエラーレスポンスを作成できる"""
        with app.app_context():
            response, status = error_response('VALIDATION_ERROR', '入力値が不正です')
            json_data = response.get_json()

            assert json_data['success'] is False
            assert json_data['error']['code'] == 'VALIDATION_ERROR'
            assert json_data['error']['message'] == '入力値が不正です'

    def test_error_response_default_status_code(self, app):
        """デフォルトのステータスコードは400"""
        with app.app_context():
            response, status = error_response('ERROR', 'エラー')

            assert status == 400

    def test_error_response_custom_status_code(self, app):
        """カスタムステータスコードを指定できる"""
        with app.app_context():
            response, status = error_response('NOT_FOUND', '見つかりません', status_code=404)

            assert status == 404

    def test_error_response_unauthorized(self, app):
        """401エラーレスポンスを作成できる"""
        with app.app_context():
            response, status = error_response('UNAUTHORIZED', 'ログインが必要です', status_code=401)
            json_data = response.get_json()

            assert status == 401
            assert json_data['error']['code'] == 'UNAUTHORIZED'

    def test_error_response_forbidden(self, app):
        """403エラーレスポンスを作成できる"""
        with app.app_context():
            response, status = error_response('FORBIDDEN', '権限がありません', status_code=403)
            json_data = response.get_json()

            assert status == 403
            assert json_data['error']['code'] == 'FORBIDDEN'


class TestPaginatedResponse:
    """paginated_response関数のテスト"""

    def test_paginated_response_basic(self, app):
        """ページネーション付きレスポンスを作成できる"""
        with app.app_context():
            items = [{'id': 1}, {'id': 2}]
            response = paginated_response(items, total=10, page=1, per_page=2)
            json_data = response.get_json()

            assert json_data['success'] is True
            assert json_data['data']['items'] == items
            assert json_data['data']['pagination']['total'] == 10
            assert json_data['data']['pagination']['page'] == 1
            assert json_data['data']['pagination']['perPage'] == 2
            assert json_data['data']['pagination']['totalPages'] == 5

    def test_paginated_response_empty_items(self, app):
        """空のリストでもページネーション情報が返る"""
        with app.app_context():
            response = paginated_response([], total=0, page=1, per_page=10)
            json_data = response.get_json()

            assert json_data['data']['items'] == []
            assert json_data['data']['pagination']['total'] == 0
            assert json_data['data']['pagination']['totalPages'] == 0

    def test_paginated_response_key_name(self, app):
        """カスタムキー名を指定できる"""
        with app.app_context():
            tasks = [{'id': 1}]
            response = paginated_response(tasks, total=1, page=1, per_page=10, key='tasks')
            json_data = response.get_json()

            assert json_data['data']['tasks'] == tasks
            assert 'items' not in json_data['data']
