"""
例外クラスとエラーハンドリングのテスト

exceptions.pyの各例外クラスをテストする。
"""

import pytest
from flask import Flask

from app.utils.exceptions import (
    AppException,
    ValidationError,
    NotFoundError,
    UnauthorizedError,
    ForbiddenError,
    ConflictError,
    register_error_handlers
)


@pytest.fixture
def app():
    """テスト用Flaskアプリケーション"""
    app = Flask(__name__)
    app.config['TESTING'] = True
    register_error_handlers(app)
    return app


@pytest.fixture
def client(app):
    """テスト用クライアント"""
    return app.test_client()


class TestAppException:
    """AppException基底クラスのテスト"""

    def test_app_exception_default_values(self):
        """デフォルト値で例外を作成できる"""
        exc = AppException('エラーが発生しました')

        assert exc.message == 'エラーが発生しました'
        assert exc.code == 'APP_ERROR'
        assert exc.status_code == 400

    def test_app_exception_custom_values(self):
        """カスタム値で例外を作成できる"""
        exc = AppException('カスタムエラー', code='CUSTOM_ERROR', status_code=500)

        assert exc.message == 'カスタムエラー'
        assert exc.code == 'CUSTOM_ERROR'
        assert exc.status_code == 500

    def test_app_exception_to_dict(self):
        """例外を辞書に変換できる"""
        exc = AppException('テストエラー', code='TEST_ERROR')
        result = exc.to_dict()

        assert result['success'] is False
        assert result['error']['code'] == 'TEST_ERROR'
        assert result['error']['message'] == 'テストエラー'


class TestValidationError:
    """ValidationErrorのテスト"""

    def test_validation_error_default_code(self):
        """デフォルトのエラーコードはVALIDATION_ERROR"""
        exc = ValidationError('入力値が不正です')

        assert exc.code == 'VALIDATION_ERROR'
        assert exc.status_code == 400

    def test_validation_error_custom_code(self):
        """カスタムエラーコードを指定できる"""
        exc = ValidationError('必須項目が未入力です', code='REQUIRED_FIELD')

        assert exc.code == 'REQUIRED_FIELD'


class TestNotFoundError:
    """NotFoundErrorのテスト"""

    def test_not_found_error_default_code(self):
        """デフォルトのエラーコードはNOT_FOUND"""
        exc = NotFoundError('リソースが見つかりません')

        assert exc.code == 'NOT_FOUND'
        assert exc.status_code == 404


class TestUnauthorizedError:
    """UnauthorizedErrorのテスト"""

    def test_unauthorized_error_default_code(self):
        """デフォルトのエラーコードはUNAUTHORIZED"""
        exc = UnauthorizedError('ログインが必要です')

        assert exc.code == 'UNAUTHORIZED'
        assert exc.status_code == 401


class TestForbiddenError:
    """ForbiddenErrorのテスト"""

    def test_forbidden_error_default_code(self):
        """デフォルトのエラーコードはFORBIDDEN"""
        exc = ForbiddenError('権限がありません')

        assert exc.code == 'FORBIDDEN'
        assert exc.status_code == 403


class TestConflictError:
    """ConflictErrorのテスト"""

    def test_conflict_error_default_code(self):
        """デフォルトのエラーコードはCONFLICT"""
        exc = ConflictError('リソースが競合しています')

        assert exc.code == 'CONFLICT'
        assert exc.status_code == 409


class TestErrorHandlers:
    """エラーハンドラのテスト"""

    def test_app_exception_handler(self, app, client):
        """AppExceptionがJSONレスポンスに変換される"""
        @app.route('/test-error')
        def raise_error():
            raise AppException('テストエラー', code='TEST_ERROR')

        response = client.get('/test-error')
        json_data = response.get_json()

        assert response.status_code == 400
        assert json_data['success'] is False
        assert json_data['error']['code'] == 'TEST_ERROR'

    def test_validation_error_handler(self, app, client):
        """ValidationErrorがJSONレスポンスに変換される"""
        @app.route('/test-validation')
        def raise_validation():
            raise ValidationError('入力エラー')

        response = client.get('/test-validation')

        assert response.status_code == 400
        assert response.get_json()['error']['code'] == 'VALIDATION_ERROR'

    def test_not_found_error_handler(self, app, client):
        """NotFoundErrorがJSONレスポンスに変換される"""
        @app.route('/test-not-found')
        def raise_not_found():
            raise NotFoundError('タスクが見つかりません')

        response = client.get('/test-not-found')

        assert response.status_code == 404
        assert response.get_json()['error']['code'] == 'NOT_FOUND'

    def test_unauthorized_error_handler(self, app, client):
        """UnauthorizedErrorがJSONレスポンスに変換される"""
        @app.route('/test-unauthorized')
        def raise_unauthorized():
            raise UnauthorizedError('ログインしてください')

        response = client.get('/test-unauthorized')

        assert response.status_code == 401
        assert response.get_json()['error']['code'] == 'UNAUTHORIZED'

    def test_forbidden_error_handler(self, app, client):
        """ForbiddenErrorがJSONレスポンスに変換される"""
        @app.route('/test-forbidden')
        def raise_forbidden():
            raise ForbiddenError('アクセス拒否')

        response = client.get('/test-forbidden')

        assert response.status_code == 403
        assert response.get_json()['error']['code'] == 'FORBIDDEN'
