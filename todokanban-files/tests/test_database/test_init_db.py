"""
データベース初期化のテスト

テーブル作成、インデックス、トリガー、ビューのテストを行う。
"""

import os
import sqlite3
import tempfile
import pytest

from app.database.connection import DatabaseConnection
from app.database.init_db import initialize_database


class TestDatabaseInitialization:
    """データベース初期化のテスト"""

    @pytest.fixture
    def db(self):
        """テスト用データベース接続を作成"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db_conn = DatabaseConnection(db_path)
            initialize_database(db_conn)
            yield db_conn

    def test_users_table_created(self, db):
        """usersテーブルが作成されることを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='users'"
            )
            assert cursor.fetchone() is not None

    def test_task_groups_table_created(self, db):
        """task_groupsテーブルが作成されることを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='task_groups'"
            )
            assert cursor.fetchone() is not None

    def test_tasks_table_created(self, db):
        """tasksテーブルが作成されることを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='tasks'"
            )
            assert cursor.fetchone() is not None

    def test_assignee_master_table_created(self, db):
        """assignee_masterテーブルが作成されることを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='assignee_master'"
            )
            assert cursor.fetchone() is not None

    def test_task_sets_table_created(self, db):
        """task_setsテーブルが作成されることを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='task_sets'"
            )
            assert cursor.fetchone() is not None

    def test_task_set_items_table_created(self, db):
        """task_set_itemsテーブルが作成されることを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='task_set_items'"
            )
            assert cursor.fetchone() is not None

    def test_default_admin_user_created(self, db):
        """デフォルト管理者ユーザーが作成されることを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT login_id, display_name, role FROM users WHERE login_id = 'admin'"
            )
            row = cursor.fetchone()
            assert row is not None
            assert row['login_id'] == 'admin'
            assert row['display_name'] == '管理者'
            assert row['role'] == 'admin'


class TestDatabaseIndexes:
    """インデックスのテスト"""

    @pytest.fixture
    def db(self):
        """テスト用データベース接続を作成"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db_conn = DatabaseConnection(db_path)
            initialize_database(db_conn)
            yield db_conn

    def test_login_id_index_exists(self, db):
        """login_idインデックスが存在することを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='index' AND name='idx_login_id'"
            )
            assert cursor.fetchone() is not None

    def test_tasks_user_status_index_exists(self, db):
        """tasks_user_statusインデックスが存在することを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='index' AND name='idx_tasks_user_status'"
            )
            assert cursor.fetchone() is not None


class TestDatabaseTriggers:
    """トリガーのテスト"""

    @pytest.fixture
    def db(self):
        """テスト用データベース接続を作成"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db_conn = DatabaseConnection(db_path)
            initialize_database(db_conn)
            yield db_conn

    def test_user_update_trigger(self, db):
        """ユーザー更新トリガーが動作することを確認"""
        with db.get_connection() as conn:
            # トリガーの存在を確認
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='trigger' AND name='update_user_timestamp'"
            )
            assert cursor.fetchone() is not None

            # 古い日時を設定してからトリガーの動作を確認
            conn.execute(
                "UPDATE users SET updated_at = '2020-01-01 00:00:00' WHERE login_id = 'admin'"
            )

        with db.get_connection() as conn:
            # ユーザー情報を更新（トリガーが発火する）
            conn.execute(
                "UPDATE users SET display_name = '管理者（更新）' WHERE login_id = 'admin'"
            )

        # 別の接続で更新後のupdated_atを確認
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT updated_at FROM users WHERE login_id = 'admin'"
            )
            new_updated_at = cursor.fetchone()['updated_at']

            # updated_atが更新されていることを確認（2020年ではない）
            assert new_updated_at != '2020-01-01 00:00:00'
            assert new_updated_at.startswith('202')  # 現在の年代

    def test_task_group_update_trigger(self, db):
        """タスクグループ更新トリガーが動作することを確認"""
        with db.get_connection() as conn:
            # トリガーの存在を確認
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='trigger' AND name='update_task_group_timestamp'"
            )
            assert cursor.fetchone() is not None

            # タスクグループを作成
            conn.execute(
                "INSERT INTO task_groups (user_id, group_name) VALUES (1, 'テストグループ')"
            )

        with db.get_connection() as conn:
            # 古い日時を設定
            conn.execute(
                "UPDATE task_groups SET updated_at = '2020-01-01 00:00:00' WHERE group_name = 'テストグループ'"
            )

        with db.get_connection() as conn:
            # グループ名を更新（トリガーが発火する）
            conn.execute(
                "UPDATE task_groups SET group_name = 'テストグループ（更新）' WHERE group_name = 'テストグループ'"
            )

        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT updated_at FROM task_groups WHERE group_name = 'テストグループ（更新）'"
            )
            new_updated_at = cursor.fetchone()['updated_at']
            # updated_atが更新されていることを確認（2020年ではない）
            assert new_updated_at != '2020-01-01 00:00:00'
            assert new_updated_at.startswith('202')  # 現在の年代


class TestDatabaseViews:
    """ビューのテスト"""

    @pytest.fixture
    def db(self):
        """テスト用データベース接続を作成"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db_conn = DatabaseConnection(db_path)
            initialize_database(db_conn)
            yield db_conn

    def test_task_group_status_view_exists(self, db):
        """v_task_group_statusビューが存在することを確認"""
        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='view' AND name='v_task_group_status'"
            )
            assert cursor.fetchone() is not None

    def test_task_group_status_view_calculation(self, db):
        """タスクグループ完了状態ビューの計算が正しいことを確認"""
        with db.get_connection() as conn:
            # タスクグループを作成
            conn.execute(
                "INSERT INTO task_groups (user_id, group_name) VALUES (1, 'テストグループ')"
            )
            group_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            # タスクを作成（2件のうち1件完了）
            conn.execute(
                "INSERT INTO tasks (user_id, group_id, task_name, work_date, status) VALUES (1, ?, 'タスク1', '2026-01-01', 'pending')",
                (group_id,)
            )
            conn.execute(
                "INSERT INTO tasks (user_id, group_id, task_name, work_date, status) VALUES (1, ?, 'タスク2', '2026-01-02', 'completed')",
                (group_id,)
            )

        with db.get_connection() as conn:
            # ビューを確認
            cursor = conn.execute(
                "SELECT total_tasks, completed_tasks, group_status, next_work_date FROM v_task_group_status WHERE group_id = ?",
                (group_id,)
            )
            row = cursor.fetchone()
            assert row['total_tasks'] == 2
            assert row['completed_tasks'] == 1
            assert row['group_status'] == 'pending'
            assert row['next_work_date'] == '2026-01-01'

    def test_task_group_status_completed(self, db):
        """全タスク完了時にグループ状態がcompletedになることを確認"""
        with db.get_connection() as conn:
            # タスクグループを作成
            conn.execute(
                "INSERT INTO task_groups (user_id, group_name) VALUES (1, '完了グループ')"
            )
            group_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            # 全タスクを完了状態で作成
            conn.execute(
                "INSERT INTO tasks (user_id, group_id, task_name, work_date, status) VALUES (1, ?, 'タスク1', '2026-01-01', 'completed')",
                (group_id,)
            )
            conn.execute(
                "INSERT INTO tasks (user_id, group_id, task_name, work_date, status) VALUES (1, ?, 'タスク2', '2026-01-02', 'completed')",
                (group_id,)
            )

        with db.get_connection() as conn:
            cursor = conn.execute(
                "SELECT group_status FROM v_task_group_status WHERE group_id = ?",
                (group_id,)
            )
            assert cursor.fetchone()['group_status'] == 'completed'


class TestForeignKeyConstraints:
    """外部キー制約のテスト"""

    @pytest.fixture
    def db(self):
        """テスト用データベース接続を作成"""
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = os.path.join(tmpdir, 'test.db')
            db_conn = DatabaseConnection(db_path)
            initialize_database(db_conn)
            yield db_conn

    def test_task_group_cascade_delete(self, db):
        """タスクグループ削除時にタスクも削除されることを確認"""
        with db.get_connection() as conn:
            # タスクグループを作成
            conn.execute(
                "INSERT INTO task_groups (user_id, group_name) VALUES (1, '削除テストグループ')"
            )
            group_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            # タスクを作成
            conn.execute(
                "INSERT INTO tasks (user_id, group_id, task_name, work_date) VALUES (1, ?, 'タスク1', '2026-01-01')",
                (group_id,)
            )

            # タスクが存在することを確認
            cursor = conn.execute("SELECT COUNT(*) FROM tasks WHERE group_id = ?", (group_id,))
            assert cursor.fetchone()[0] == 1

            # タスクグループを削除
            conn.execute("DELETE FROM task_groups WHERE group_id = ?", (group_id,))

            # タスクも削除されていることを確認
            cursor = conn.execute("SELECT COUNT(*) FROM tasks WHERE group_id = ?", (group_id,))
            assert cursor.fetchone()[0] == 0

    def test_user_cascade_delete(self, db):
        """ユーザー削除時に関連データも削除されることを確認"""
        with db.get_connection() as conn:
            # テストユーザーを作成
            conn.execute(
                "INSERT INTO users (login_id, display_name, password_hash, role) VALUES ('testuser', 'テストユーザー', 'hash', 'user')"
            )
            user_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            # タスクグループを作成
            conn.execute(
                "INSERT INTO task_groups (user_id, group_name) VALUES (?, 'テストグループ')",
                (user_id,)
            )
            group_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            # タスクを作成
            conn.execute(
                "INSERT INTO tasks (user_id, group_id, task_name, work_date) VALUES (?, ?, 'タスク1', '2026-01-01')",
                (user_id, group_id)
            )

            # 担当者を作成
            conn.execute(
                "INSERT INTO assignee_master (user_id, assignee_name) VALUES (?, '担当者A')",
                (user_id,)
            )

            # ユーザーを削除
            conn.execute("DELETE FROM users WHERE user_id = ?", (user_id,))

            # 関連データも削除されていることを確認
            assert conn.execute("SELECT COUNT(*) FROM task_groups WHERE user_id = ?", (user_id,)).fetchone()[0] == 0
            assert conn.execute("SELECT COUNT(*) FROM tasks WHERE user_id = ?", (user_id,)).fetchone()[0] == 0
            assert conn.execute("SELECT COUNT(*) FROM assignee_master WHERE user_id = ?", (user_id,)).fetchone()[0] == 0
