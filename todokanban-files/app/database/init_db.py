"""
データベース初期化モジュール

データベースの初期化とマイグレーションを実行する。
"""

import os
import logging
from typing import Optional

from .connection import DatabaseConnection


# ロガーの設定
logger = logging.getLogger(__name__)


def get_sql_script_path() -> str:
    """
    初期化SQLスクリプトのパスを取得

    Returns:
        str: init.sqlファイルの絶対パス
    """
    # このファイルからの相対パスで取得
    current_dir = os.path.dirname(os.path.abspath(__file__))
    return os.path.join(current_dir, 'migrations', 'init.sql')


def initialize_database(db: DatabaseConnection, sql_path: Optional[str] = None) -> None:
    """
    データベースを初期化

    初期化SQLスクリプトを実行して、テーブル、インデックス、トリガー、ビューを作成する。

    Args:
        db: DatabaseConnectionインスタンス
        sql_path: 初期化SQLスクリプトのパス。Noneの場合はデフォルトのパスを使用

    Raises:
        FileNotFoundError: SQLスクリプトが見つからない場合
        sqlite3.Error: SQL実行エラー
    """
    if sql_path is None:
        sql_path = get_sql_script_path()

    if not os.path.exists(sql_path):
        raise FileNotFoundError(f"初期化SQLスクリプトが見つかりません: {sql_path}")

    logger.info(f"データベース初期化を開始します: {db.get_db_path()}")

    # SQLスクリプトを読み込んで実行
    with open(sql_path, 'r', encoding='utf-8') as f:
        sql_script = f.read()

    with db.get_connection() as conn:
        conn.executescript(sql_script)

    logger.info("データベース初期化が完了しました")


def check_database_initialized(db: DatabaseConnection) -> bool:
    """
    データベースが初期化済みかどうかを確認

    usersテーブルの存在で初期化済みを判定する。

    Args:
        db: DatabaseConnectionインスタンス

    Returns:
        bool: 初期化済みの場合True
    """
    with db.get_connection() as conn:
        cursor = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='users'"
        )
        return cursor.fetchone() is not None


def ensure_database_initialized(db: DatabaseConnection) -> None:
    """
    データベースが初期化されていることを確認し、必要に応じて初期化

    Args:
        db: DatabaseConnectionインスタンス
    """
    if not check_database_initialized(db):
        logger.info("データベースが未初期化のため、初期化を実行します")
        initialize_database(db)
    else:
        logger.debug("データベースは既に初期化済みです")


def reset_database(db: DatabaseConnection) -> None:
    """
    データベースをリセット（全データ削除して再初期化）

    警告: この操作はすべてのデータを削除します。

    Args:
        db: DatabaseConnectionインスタンス
    """
    logger.warning("データベースのリセットを開始します")

    with db.get_connection() as conn:
        # 全テーブルを削除
        tables = [
            'task_set_items',
            'task_sets',
            'assignee_master',
            'tasks',
            'task_groups',
            'users'
        ]
        for table in tables:
            conn.execute(f"DROP TABLE IF EXISTS {table}")

        # ビューを削除
        conn.execute("DROP VIEW IF EXISTS v_task_group_status")

        # トリガーを削除
        triggers = [
            'update_user_timestamp',
            'update_task_group_timestamp',
            'update_task_timestamp',
            'update_task_set_timestamp'
        ]
        for trigger in triggers:
            conn.execute(f"DROP TRIGGER IF EXISTS {trigger}")

    # 再初期化
    initialize_database(db)
    logger.info("データベースのリセットが完了しました")


# コマンドライン実行用
if __name__ == '__main__':
    import argparse
    import sys

    # ログ設定
    logging.basicConfig(
        level=logging.INFO,
        format='[%(asctime)s] %(levelname)s: %(message)s'
    )

    parser = argparse.ArgumentParser(description='データベース初期化スクリプト')
    parser.add_argument(
        '--db-path',
        default='/app/db/todokanban.db',
        help='データベースファイルのパス'
    )
    parser.add_argument(
        '--reset',
        action='store_true',
        help='既存のデータベースをリセットする'
    )
    parser.add_argument(
        '--force',
        action='store_true',
        help='確認なしで実行する'
    )

    args = parser.parse_args()

    db = DatabaseConnection(args.db_path)

    if args.reset:
        if not args.force:
            response = input("警告: すべてのデータが削除されます。続行しますか？ (yes/no): ")
            if response.lower() != 'yes':
                print("キャンセルしました")
                sys.exit(0)
        reset_database(db)
    else:
        ensure_database_initialized(db)

    print("完了しました")
