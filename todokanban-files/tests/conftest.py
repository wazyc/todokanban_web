"""
TODO Kanban Web テスト用フィクスチャ

pytest共通フィクスチャを定義する。
"""

import os
import tempfile
import pytest

from app import create_app


@pytest.fixture
def app():
    """
    テスト用Flaskアプリケーションを作成

    Returns:
        Flask: テスト用アプリケーション
    """
    # テスト用一時ディレクトリ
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

    yield app

    # クリーンアップ
    os.close(db_fd)
    os.unlink(db_path)


@pytest.fixture
def client(app):
    """
    テスト用HTTPクライアントを作成

    Args:
        app: テスト用Flaskアプリケーション

    Returns:
        FlaskClient: テストクライアント
    """
    return app.test_client()


@pytest.fixture
def runner(app):
    """
    テスト用CLIランナーを作成

    Args:
        app: テスト用Flaskアプリケーション

    Returns:
        FlaskCliRunner: CLIランナー
    """
    return app.test_cli_runner()
