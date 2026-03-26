"""
データベース接続管理モジュール

SQLiteデータベースへの接続を管理し、WALモード、外部キー制約などを設定する。
"""

import os
import sqlite3
from contextlib import contextmanager
from typing import Generator, Optional


class DatabaseConnection:
    """
    データベース接続管理クラス

    SQLiteデータベースへの接続を管理し、以下の機能を提供する：
    - WALモードの有効化（複数端末からの同時アクセス対応）
    - 外部キー制約の有効化
    - コンテキストマネージャーによる自動コミット/ロールバック

    使用例:
        db = DatabaseConnection('/path/to/database.db')
        with db.get_connection() as conn:
            cursor = conn.execute("SELECT * FROM users")
            rows = cursor.fetchall()
    """

    def __init__(self, db_path: str, timeout: float = 10.0):
        """
        DatabaseConnectionを初期化

        Args:
            db_path: データベースファイルのパス
            timeout: 接続タイムアウト（秒）。デフォルトは10秒
        """
        self.db_path = db_path
        self.timeout = timeout
        self._ensure_database_directory()

    def _ensure_database_directory(self) -> None:
        """
        データベースファイルのディレクトリが存在することを確認

        ディレクトリが存在しない場合は作成する。
        """
        db_dir = os.path.dirname(self.db_path)
        if db_dir:  # 空文字列でない場合のみ
            try:
                os.makedirs(db_dir, exist_ok=True)
            except PermissionError as e:
                raise PermissionError(
                    f'データベースディレクトリの作成に失敗しました: {db_dir}\n'
                    f'権限を確認してください。エラー: {e}'
                )

    @contextmanager
    def get_connection(self) -> Generator[sqlite3.Connection, None, None]:
        """
        データベース接続のコンテキストマネージャー

        コンテキスト終了時に自動でコミットまたはロールバックを行う。
        例外が発生した場合は自動でロールバックされる。

        Yields:
            sqlite3.Connection: データベース接続オブジェクト

        Raises:
            sqlite3.Error: データベース接続エラー

        使用例:
            with db.get_connection() as conn:
                conn.execute("INSERT INTO users (name) VALUES (?)", ("Alice",))
        """
        conn: Optional[sqlite3.Connection] = None
        try:
            conn = sqlite3.connect(self.db_path, timeout=self.timeout)
            # 列名でアクセス可能にする
            conn.row_factory = sqlite3.Row
            # WALモード有効化（複数端末対応）
            conn.execute("PRAGMA journal_mode=WAL")
            # 外部キー制約を有効化
            conn.execute("PRAGMA foreign_keys=ON")

            yield conn

            # 正常終了時はコミット
            conn.commit()
        except Exception:
            # 例外発生時はロールバック
            if conn is not None:
                conn.rollback()
            raise
        finally:
            # 接続を閉じる
            if conn is not None:
                conn.close()

    def get_db_path(self) -> str:
        """
        データベースファイルパスを取得

        Returns:
            str: データベースファイルのパス
        """
        return self.db_path
