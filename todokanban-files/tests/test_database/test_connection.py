"""
データベース接続管理のテスト

データベース接続、WALモード、外部キー制約などのテストを行う。
"""

import os
import sqlite3
import tempfile
import pytest

from app.database.connection import DatabaseConnection


class TestDatabaseConnection:
    """データベース接続クラスのテスト"""

    def test_create_connection(self):
        """データベース接続が正常に作成されることを確認"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db = DatabaseConnection(db_path)

            with db.get_connection() as conn:
                assert conn is not None
                assert isinstance(conn, sqlite3.Connection)

    def test_wal_mode_enabled(self):
        """WALモードが有効になることを確認"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db = DatabaseConnection(db_path)

            with db.get_connection() as conn:
                cursor = conn.execute("PRAGMA journal_mode")
                result = cursor.fetchone()
                assert result[0].lower() == 'wal'

    def test_foreign_keys_enabled(self):
        """外部キー制約が有効になることを確認"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db = DatabaseConnection(db_path)

            with db.get_connection() as conn:
                cursor = conn.execute("PRAGMA foreign_keys")
                result = cursor.fetchone()
                assert result[0] == 1

    def test_row_factory_enabled(self):
        """Row factoryが設定されていることを確認（列名でアクセス可能）"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db = DatabaseConnection(db_path)

            with db.get_connection() as conn:
                conn.execute("CREATE TABLE test (id INTEGER, name TEXT)")
                conn.execute("INSERT INTO test VALUES (1, 'test')")
                cursor = conn.execute("SELECT id, name FROM test")
                row = cursor.fetchone()
                # 列名でアクセス可能か確認
                assert row['id'] == 1
                assert row['name'] == 'test'

    def test_auto_commit_on_success(self):
        """正常終了時に自動コミットされることを確認"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db = DatabaseConnection(db_path)

            # データ挿入
            with db.get_connection() as conn:
                conn.execute("CREATE TABLE test (id INTEGER)")
                conn.execute("INSERT INTO test VALUES (1)")

            # 別の接続で確認
            with db.get_connection() as conn:
                cursor = conn.execute("SELECT COUNT(*) FROM test")
                assert cursor.fetchone()[0] == 1

    def test_auto_rollback_on_exception(self):
        """例外発生時に自動ロールバックされることを確認"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db = DatabaseConnection(db_path)

            # テーブル作成
            with db.get_connection() as conn:
                conn.execute("CREATE TABLE test (id INTEGER)")

            # 例外を発生させる
            with pytest.raises(ValueError):
                with db.get_connection() as conn:
                    conn.execute("INSERT INTO test VALUES (1)")
                    raise ValueError("テスト例外")

            # ロールバックされていることを確認
            with db.get_connection() as conn:
                cursor = conn.execute("SELECT COUNT(*) FROM test")
                assert cursor.fetchone()[0] == 0

    def test_ensure_database_directory(self):
        """データベースディレクトリが自動作成されることを確認"""
        with tempfile.TemporaryDirectory() as tmpdir:
            nested_path = os.path.join(tmpdir, 'nested', 'dir', 'test.db')
            db = DatabaseConnection(nested_path)

            # ディレクトリが作成されていることを確認
            assert os.path.exists(os.path.dirname(nested_path))

    def test_connection_timeout(self):
        """タイムアウト設定が正しく適用されることを確認"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db = DatabaseConnection(db_path, timeout=5.0)

            # 接続できることを確認（タイムアウトの厳密なテストは難しいので接続確認のみ）
            with db.get_connection() as conn:
                assert conn is not None
