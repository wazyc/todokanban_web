"""
TODO Kanban Web ルート定義パッケージ

各APIエンドポイントのルート定義を管理する。
"""

from .auth import create_auth_blueprint
from .pages import create_pages_blueprint

__all__ = [
    'create_auth_blueprint',
    'create_pages_blueprint',
]
