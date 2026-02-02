"""
Gunicorn設定ファイル

TODO Kanban Web アプリケーション用のGunicorn WSGI設定。
開発環境と本番環境で適切なパラメータを自動調整します。
"""

import os
import logging
import logging.handlers
import multiprocessing

# サーバーソケット
# Docker内部でバインドするアドレスとポート
bind = "0.0.0.0:5000"
backlog = 2048

# ワーカープロセス
# デフォルト: (CPU数 × 2) + 1
# 環境変数GUNICORN_WORKERSで上書き可能
workers = int(os.environ.get('GUNICORN_WORKERS', multiprocessing.cpu_count() * 2 + 1))
worker_class = 'sync'
worker_connections = 1000
timeout = 30
keepalive = 2

# 開発環境でのリロード設定
# FLASK_ENV=developmentの場合、コード変更時に自動再起動
reload = os.environ.get('FLASK_ENV', 'production') == 'development'
reload_extra_files = []

# ロギング設定
loglevel = os.environ.get('LOG_LEVEL', 'info').lower()
access_log_format = '%(h)s %(l)s %(u)s %(t)s "%(r)s" %(s)s %(b)s "%(f)s" "%(a)s"'

# アクセスログとエラーログのパス（ローテーション設定は後処理フックで適用）
accesslog = '/app/logs/gunicorn-access.log'
errorlog = '/app/logs/gunicorn-error.log'


def on_starting(server):
    """
    Gunicorn起動時にログハンドラーを設定
    RotatingFileHandlerでログローテーション機能を追加
    """
    # ログディレクトリの作成（既に存在する場合はスキップ）
    log_dir = '/app/logs'
    try:
        os.makedirs(log_dir, exist_ok=True)
    except PermissionError:
        # ボリュームマウントされたディレクトリの場合、既に存在するのでスキップ
        pass
    
    # エラーログのローテーション設定
    try:
        error_handler = logging.handlers.RotatingFileHandler(
            '/app/logs/gunicorn-error.log',
            maxBytes=10 * 1024 * 1024,  # 10MB
            backupCount=5,
            encoding='utf-8'
        )
        error_handler.setFormatter(logging.Formatter(
            '[%(asctime)s] [%(process)d] [%(levelname)s] %(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        ))
        server.log.error_log.addHandler(error_handler)
    except (PermissionError, OSError) as e:
        server.log.error(f"Failed to setup error log rotation: {e}")
    
    # アクセスログのローテーション設定
    try:
        access_handler = logging.handlers.RotatingFileHandler(
            '/app/logs/gunicorn-access.log',
            maxBytes=10 * 1024 * 1024,  # 10MB
            backupCount=5,
            encoding='utf-8'
        )
        access_handler.setFormatter(logging.Formatter('%(message)s'))
        server.log.access_log.addHandler(access_handler)
    except (PermissionError, OSError) as e:
        server.log.error(f"Failed to setup access log rotation: {e}")

# プロセス命名
proc_name = 'todokanban'

# サーバーメカニクス
daemon = False
pidfile = None
umask = 0
user = None
group = None
tmp_upload_dir = None

# デバッグ用
spew = False
