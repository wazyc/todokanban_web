"""
例外クラスとエラーハンドリング

アプリケーション全体で使用する例外クラスを定義する。
"""

from typing import Any, Dict

from flask import Flask, jsonify


class AppException(Exception):
    """
    アプリケーション例外の基底クラス

    全てのアプリケーション固有例外はこのクラスを継承する。

    使用例:
        raise AppException('エラーが発生しました', code='CUSTOM_ERROR', status_code=500)
    """

    def __init__(
        self,
        message: str,
        code: str = 'APP_ERROR',
        status_code: int = 400
    ):
        """
        AppExceptionを初期化

        Args:
            message: エラーメッセージ
            code: エラーコード
            status_code: HTTPステータスコード
        """
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code

    def to_dict(self) -> Dict[str, Any]:
        """
        例外をレスポンス用辞書に変換

        Returns:
            エラーレスポンス形式の辞書
        """
        return {
            'success': False,
            'error': {
                'code': self.code,
                'message': self.message
            }
        }


class ValidationError(AppException):
    """
    バリデーションエラー

    入力値が不正な場合に発生する。
    ステータスコード: 400

    使用例:
        raise ValidationError('タスク名は必須です')
    """

    def __init__(self, message: str, code: str = 'VALIDATION_ERROR'):
        super().__init__(message, code=code, status_code=400)


class NotFoundError(AppException):
    """
    リソース未検出エラー

    指定されたリソースが見つからない場合に発生する。
    ステータスコード: 404

    使用例:
        raise NotFoundError('タスクが見つかりません')
    """

    def __init__(self, message: str, code: str = 'NOT_FOUND'):
        super().__init__(message, code=code, status_code=404)


class UnauthorizedError(AppException):
    """
    認証エラー

    認証が必要な操作で認証されていない場合に発生する。
    ステータスコード: 401

    使用例:
        raise UnauthorizedError('ログインが必要です')
    """

    def __init__(self, message: str, code: str = 'UNAUTHORIZED'):
        super().__init__(message, code=code, status_code=401)


class ForbiddenError(AppException):
    """
    認可エラー

    権限のない操作を実行しようとした場合に発生する。
    ステータスコード: 403

    使用例:
        raise ForbiddenError('この操作を行う権限がありません')
    """

    def __init__(self, message: str, code: str = 'FORBIDDEN'):
        super().__init__(message, code=code, status_code=403)


class ConflictError(AppException):
    """
    競合エラー

    リソースが競合している場合に発生する（例: 重複キー）。
    ステータスコード: 409

    使用例:
        raise ConflictError('同名の担当者が既に存在します')
    """

    def __init__(self, message: str, code: str = 'CONFLICT'):
        super().__init__(message, code=code, status_code=409)


def register_error_handlers(app: Flask) -> None:
    """
    Flaskアプリにエラーハンドラを登録

    全てのAppException派生クラスをJSONレスポンスに変換する。

    Args:
        app: Flaskアプリケーションインスタンス

    使用例:
        app = Flask(__name__)
        register_error_handlers(app)
    """

    @app.errorhandler(AppException)
    def handle_app_exception(error: AppException):
        """AppExceptionをJSONレスポンスに変換"""
        return jsonify(error.to_dict()), error.status_code
