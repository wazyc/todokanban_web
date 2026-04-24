"""
TODO Kanban Web Flaskアプリケーション

タスクをグループ単位で管理するWebアプリケーションのバックエンド。
"""

import os
import logging
from datetime import timedelta
from logging.handlers import RotatingFileHandler
from flask import Flask, jsonify


def create_app(test_config=None):
    """
    Flaskアプリケーションファクトリ

    Args:
        test_config: テスト用の設定辞書。Noneの場合は環境変数から設定を読み込む

    Returns:
        Flask: 設定済みのFlaskアプリケーション
    """
    # APP_ROOTを取得（test_configまたは環境変数から）
    # 静的ファイルのURLパスに使用するため、先に取得する
    # 先頭・末尾のスラッシュを除去して正規化（例: "todo/" → "todo"）
    if test_config and 'APP_ROOT' in test_config:
        app_root = test_config['APP_ROOT'].strip('/')
    else:
        app_root = os.environ.get('APP_ROOT', 'todokanban').strip('/')

    # アプリケーションインスタンスの作成
    # static_url_pathにAPP_ROOTを含めることで、リバースプロキシ配下でも静的ファイルが正しく配信される
    app = Flask(
        __name__,
        static_folder='../static',
        static_url_path=f'/{app_root}/static',
        template_folder='../templates'
    )

    # 設定の読み込み
    _configure_app(app, test_config)

    # ロギングの設定
    _configure_logging(app)

    # データベースの初期化（DBファイルが無い場合は自動作成）
    _initialize_database(app)

    # ルートの登録
    _register_routes(app)

    # エラーハンドラーの登録
    _register_error_handlers(app)

    app.logger.info('TODO Kanban Web アプリケーションが起動しました')

    return app


def _configure_app(app: Flask, test_config=None):
    """
    アプリケーション設定を行う

    Args:
        app: Flaskアプリケーション
        test_config: テスト用の設定辞書
    """
    # 開発環境判定: Docker環境では/app配下、ローカル開発ではプロジェクトルート配下を使用
    # /appディレクトリが存在し、かつ書き込み可能な場合はDocker環境と判定
    is_docker = os.path.exists('/app') and os.access('/app', os.W_OK)
    
    # デフォルトパスの設定
    if is_docker:
        # Docker環境: コンテナ内のパス
        default_db_path = '/app/db/todokanban.db'
        default_log_dir = '/app/logs'
    else:
        # ローカル開発環境: プロジェクトルート配下
        # このファイルは todokanban-files/app/__init__.py なので、2階層上がプロジェクトルート
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
        default_db_path = os.path.join(project_root, 'db', 'todokanban.db')
        default_log_dir = os.path.join(project_root, 'logs')
    
    # 環境変数から設定を取得（空文字列の場合はデフォルト値を使用）
    database_path = os.environ.get('DATABASE_PATH') or default_db_path
    log_dir = os.environ.get('LOG_DIR') or default_log_dir
    
    # セッションクッキーの有効期限（日数、デフォルト30日）
    session_lifetime_days = int(os.environ.get('SESSION_LIFETIME_DAYS', '30'))
    
    # セッションクッキーの Secure フラグ（HTTPS必須化、本番環境で推奨）
    session_cookie_secure = os.environ.get('SESSION_COOKIE_SECURE', '0') in ('1', 'true', 'True', 'yes')
    
    # デフォルト設定
    # APP_ROOTは先頭・末尾のスラッシュを除去して正規化
    app.config.from_mapping(
        SECRET_KEY=os.environ.get('SECRET_KEY', 'dev-secret-key'),
        DATABASE_PATH=database_path,
        APP_ROOT=os.environ.get('APP_ROOT', 'todokanban').strip('/'),
        LOG_DIR=log_dir,
        LOG_LEVEL=os.environ.get('LOG_LEVEL', 'DEBUG'),
        # セッション設定
        PERMANENT_SESSION_LIFETIME=timedelta(days=session_lifetime_days),
        SESSION_COOKIE_SAMESITE='Lax',
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SECURE=session_cookie_secure,
        # 以下は Flask-Session 用（現在未使用のため無効）
        SESSION_TYPE='filesystem',
        SESSION_PERMANENT=False,
    )

    # テスト設定のオーバーライド
    if test_config is not None:
        app.config.update(test_config)
    
    # デバッグ: 環境判定結果と設定パスを出力（開発時のみ）
    if os.environ.get('FLASK_DEBUG') == '1':
        print(f'[DEBUG] 環境判定: Docker={is_docker}')
        print(f'[DEBUG] DATABASE_PATH: {app.config.get("DATABASE_PATH")}')
        print(f'[DEBUG] LOG_DIR: {app.config.get("LOG_DIR")}')


def _configure_logging(app: Flask):
    """
    ロギング設定を行う

    Args:
        app: Flaskアプリケーション
    """
    log_level_str = app.config.get('LOG_LEVEL', 'DEBUG')
    log_level = getattr(logging, log_level_str.upper(), logging.DEBUG)
    log_dir = app.config.get('LOG_DIR')
    
    # LOG_DIRが設定されていない場合はエラー
    if not log_dir:
        raise ValueError('LOG_DIRが設定されていません')

    # ログディレクトリの作成（親ディレクトリも含めて作成）
    try:
        os.makedirs(log_dir, exist_ok=True)
    except PermissionError as e:
        # 権限エラーの場合は詳細なエラーメッセージを出力
        raise PermissionError(
            f'ログディレクトリの作成に失敗しました: {log_dir}\n'
            f'権限を確認してください。エラー: {e}'
        )

    # ログフォーマット
    formatter = logging.Formatter(
        '[%(asctime)s] %(levelname)s in %(module)s: %(message)s'
    )

    # ファイルハンドラー（ローテーション付き）
    log_file = os.path.join(log_dir, 'app.log')
    file_handler = RotatingFileHandler(
        log_file,
        maxBytes=10 * 1024 * 1024,  # 10MB
        backupCount=5
    )
    file_handler.setFormatter(formatter)
    file_handler.setLevel(log_level)

    # コンソールハンドラー
    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)
    console_handler.setLevel(log_level)

    # アプリケーションロガーに追加
    app.logger.addHandler(file_handler)
    app.logger.addHandler(console_handler)
    app.logger.setLevel(log_level)


def _initialize_database(app: Flask):
    """
    データベースを初期化する

    DBファイルが存在しない場合、または未初期化の場合は自動的に初期化を行う。
    テスト環境（TESTING=True）では、テスト側で初期化を制御するためスキップする。

    Args:
        app: Flaskアプリケーション
    """
    # テスト環境では初期化をスキップ（テスト側で制御）
    if app.config.get('TESTING'):
        return

    from app.database.connection import DatabaseConnection
    from app.database.init_db import ensure_database_initialized

    db_path = app.config.get('DATABASE_PATH')
    if not db_path:
        app.logger.warning('DATABASE_PATHが設定されていません')
        return

    # データベースディレクトリの作成（親ディレクトリも含めて作成）
    db_dir = os.path.dirname(db_path)
    try:
        os.makedirs(db_dir, exist_ok=True)
    except PermissionError as e:
        app.logger.error(f'データベースディレクトリの作成に失敗しました: {db_dir}')
        raise PermissionError(
            f'データベースディレクトリの作成に失敗しました: {db_dir}\n'
            f'権限を確認してください。エラー: {e}'
        )

    try:
        db = DatabaseConnection(db_path)
        ensure_database_initialized(db)
        app.logger.info(f'データベース初期化確認完了: {db_path}')
    except Exception as e:
        app.logger.error(f'データベース初期化エラー: {e}')
        raise


def _register_routes(app: Flask):
    """
    ルートを登録する

    Args:
        app: Flaskアプリケーション
    """
    from app.utils.decorators import login_required, admin_required
    from app.routes.auth import create_auth_blueprint
    from app.routes.pages import create_pages_blueprint
    from app.routes.task_groups import create_task_groups_blueprint
    from app.routes.tasks import create_tasks_blueprint
    from app.routes.assignees import create_assignees_blueprint
    from app.routes.task_sets import create_task_sets_blueprint
    from app.routes.system import create_system_blueprint
    from app.routes.admin import create_admin_blueprint
    from app.routes.profile import create_profile_blueprint

    app_root = app.config.get('APP_ROOT', 'todokanban')

    # 認証APIを登録
    auth_bp = create_auth_blueprint(app_root)
    app.register_blueprint(auth_bp)

    # ページ表示ルートを登録
    pages_bp = create_pages_blueprint(app_root)
    app.register_blueprint(pages_bp)

    # タスクグループAPIを登録
    task_groups_bp = create_task_groups_blueprint(app_root)
    app.register_blueprint(task_groups_bp)

    # タスクAPIを登録
    tasks_bp = create_tasks_blueprint(app_root)
    app.register_blueprint(tasks_bp)

    # 担当者マスタAPIを登録
    assignees_bp = create_assignees_blueprint(app_root)
    app.register_blueprint(assignees_bp)

    # タスクセットAPIを登録
    task_sets_bp = create_task_sets_blueprint(app_root)
    app.register_blueprint(task_sets_bp)

    # システム設定APIを登録
    system_bp = create_system_blueprint(app_root)
    app.register_blueprint(system_bp)

    # 管理者APIを登録
    admin_bp = create_admin_blueprint(app_root)
    app.register_blueprint(admin_bp)

    # プロフィールAPIを登録
    profile_bp = create_profile_blueprint(app_root)
    app.register_blueprint(profile_bp)

    # ヘルスチェックエンドポイント
    @app.route(f'/{app_root}/api/health')
    def health_check():
        """
        ヘルスチェック用エンドポイント

        Returns:
            JSON: ステータスとバージョン情報
        """
        return jsonify({
            'success': True,
            'data': {
                'status': 'healthy',
                'version': '1.0.0'
            }
        })

    # テスト用エンドポイント（テスト環境でのみ使用）
    if app.config.get('TESTING'):
        @app.route(f'/{app_root}/api/protected-test')
        @login_required
        def protected_test():
            """認証テスト用エンドポイント"""
            return jsonify({
                'success': True,
                'data': {'message': 'authenticated'}
            })

        @app.route(f'/{app_root}/api/admin-test')
        @admin_required
        def admin_test():
            """管理者認証テスト用エンドポイント"""
            return jsonify({
                'success': True,
                'data': {'message': 'admin authenticated'}
            })


def _register_error_handlers(app: Flask):
    """
    エラーハンドラーを登録する

    Args:
        app: Flaskアプリケーション
    """
    from app.utils.exceptions import register_error_handlers as register_app_exceptions

    # アプリケーション例外のハンドラを登録
    register_app_exceptions(app)

    @app.errorhandler(404)
    def not_found(error):
        """404エラーハンドラー"""
        return jsonify({
            'success': False,
            'error': {
                'code': 'NOT_FOUND',
                'message': 'リソースが見つかりません'
            }
        }), 404

    @app.errorhandler(500)
    def internal_error(error):
        """500エラーハンドラー"""
        app.logger.error(f'内部エラー: {error}')
        return jsonify({
            'success': False,
            'error': {
                'code': 'SERVER_ERROR',
                'message': '予期しないエラーが発生しました'
            }
        }), 500


# アプリケーションの作成（FLASKコマンド用）
# テスト実行時はこのグローバルインスタンスを作成しない
if os.environ.get('FLASK_SKIP_GLOBAL_APP', '').lower() != 'true':
    application = create_app()
