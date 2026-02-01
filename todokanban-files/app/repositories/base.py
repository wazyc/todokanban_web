"""
リポジトリ基底クラス

全リポジトリで共通のCRUD操作を提供する。
"""

import sqlite3
from typing import Any, Dict, List, Optional

from app.database.connection import DatabaseConnection


class BaseRepository:
    """
    リポジトリ基底クラス

    データベースへの共通CRUD操作を提供する。
    各エンティティ用リポジトリはこのクラスを継承し、
    table_nameとprimary_keyを設定する。

    使用例:
        class UserRepository(BaseRepository):
            def __init__(self, db: DatabaseConnection):
                super().__init__(db)
                self.table_name = 'users'
                self.primary_key = 'user_id'
    """

    def __init__(self, db: DatabaseConnection):
        """
        BaseRepositoryを初期化

        Args:
            db: DatabaseConnectionインスタンス
        """
        self.db = db
        self.table_name: str = ''
        self.primary_key: str = 'id'

    def find_by_id(self, id_value: int) -> Optional[Dict[str, Any]]:
        """
        主キーでレコードを検索

        Args:
            id_value: 主キーの値

        Returns:
            レコードの辞書、見つからない場合はNone
        """
        with self.db.get_connection() as conn:
            cursor = conn.execute(
                f"SELECT * FROM {self.table_name} WHERE {self.primary_key} = ?",
                (id_value,)
            )
            row = cursor.fetchone()
            return self._row_to_dict(row) if row else None

    def find_all(self, limit: Optional[int] = None, offset: int = 0) -> List[Dict[str, Any]]:
        """
        全レコードを取得

        Args:
            limit: 取得件数の上限（Noneの場合は全件）
            offset: 取得開始位置

        Returns:
            レコードのリスト
        """
        with self.db.get_connection() as conn:
            query = f"SELECT * FROM {self.table_name}"
            params: List[Any] = []

            if limit is not None:
                query += " LIMIT ? OFFSET ?"
                params = [limit, offset]

            cursor = conn.execute(query, params)
            return [self._row_to_dict(row) for row in cursor.fetchall()]

    def find_by(
        self,
        conditions: Dict[str, Any],
        limit: Optional[int] = None,
        offset: int = 0,
        order_by: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        条件に一致するレコードを検索

        Args:
            conditions: 検索条件（カラム名: 値の辞書）
            limit: 取得件数の上限
            offset: 取得開始位置
            order_by: ソート条件（例: "created_at DESC"）

        Returns:
            レコードのリスト
        """
        with self.db.get_connection() as conn:
            where_clauses = [f"{key} = ?" for key in conditions.keys()]
            where_sql = " AND ".join(where_clauses)

            query = f"SELECT * FROM {self.table_name} WHERE {where_sql}"
            params: List[Any] = list(conditions.values())

            if order_by:
                query += f" ORDER BY {order_by}"

            if limit is not None:
                query += " LIMIT ? OFFSET ?"
                params.extend([limit, offset])

            cursor = conn.execute(query, params)
            return [self._row_to_dict(row) for row in cursor.fetchall()]

    def find_one_by(self, conditions: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """
        条件に一致する最初のレコードを検索

        Args:
            conditions: 検索条件（カラム名: 値の辞書）

        Returns:
            レコードの辞書、見つからない場合はNone
        """
        results = self.find_by(conditions, limit=1)
        return results[0] if results else None

    def insert(self, data: Dict[str, Any]) -> int:
        """
        新規レコードを挿入

        Args:
            data: 挿入するデータ（カラム名: 値の辞書）

        Returns:
            挿入されたレコードの主キー値

        Raises:
            sqlite3.IntegrityError: 一意制約違反など
        """
        with self.db.get_connection() as conn:
            columns = ", ".join(data.keys())
            placeholders = ", ".join(["?" for _ in data])

            query = f"INSERT INTO {self.table_name} ({columns}) VALUES ({placeholders})"
            cursor = conn.execute(query, list(data.values()))

            return cursor.lastrowid or 0

    def update(self, id_value: int, data: Dict[str, Any]) -> bool:
        """
        レコードを更新

        Args:
            id_value: 更新対象の主キー値
            data: 更新するデータ（カラム名: 値の辞書）

        Returns:
            更新された場合True、対象が存在しない場合False
        """
        with self.db.get_connection() as conn:
            set_clauses = [f"{key} = ?" for key in data.keys()]
            set_sql = ", ".join(set_clauses)

            query = f"UPDATE {self.table_name} SET {set_sql} WHERE {self.primary_key} = ?"
            params = list(data.values()) + [id_value]

            cursor = conn.execute(query, params)
            return cursor.rowcount > 0

    def delete(self, id_value: int) -> bool:
        """
        レコードを削除

        Args:
            id_value: 削除対象の主キー値

        Returns:
            削除された場合True、対象が存在しない場合False
        """
        with self.db.get_connection() as conn:
            query = f"DELETE FROM {self.table_name} WHERE {self.primary_key} = ?"
            cursor = conn.execute(query, (id_value,))
            return cursor.rowcount > 0

    def count(self, conditions: Optional[Dict[str, Any]] = None) -> int:
        """
        レコード件数を取得

        Args:
            conditions: カウント条件（Noneの場合は全件）

        Returns:
            レコード件数
        """
        with self.db.get_connection() as conn:
            query = f"SELECT COUNT(*) FROM {self.table_name}"
            params: List[Any] = []

            if conditions:
                where_clauses = [f"{key} = ?" for key in conditions.keys()]
                where_sql = " AND ".join(where_clauses)
                query += f" WHERE {where_sql}"
                params = list(conditions.values())

            cursor = conn.execute(query, params)
            return cursor.fetchone()[0]

    def exists(self, id_value: int) -> bool:
        """
        レコードの存在を確認

        Args:
            id_value: 確認対象の主キー値

        Returns:
            存在する場合True
        """
        with self.db.get_connection() as conn:
            query = f"SELECT 1 FROM {self.table_name} WHERE {self.primary_key} = ? LIMIT 1"
            cursor = conn.execute(query, (id_value,))
            return cursor.fetchone() is not None

    def _row_to_dict(self, row: sqlite3.Row) -> Dict[str, Any]:
        """
        SQLite RowをDictに変換

        Args:
            row: SQLite Rowオブジェクト

        Returns:
            カラム名をキーとする辞書
        """
        return dict(row)

    def execute_query(
        self,
        query: str,
        params: Optional[List[Any]] = None
    ) -> List[Dict[str, Any]]:
        """
        カスタムクエリを実行（SELECT用）

        Args:
            query: SQLクエリ
            params: クエリパラメータ

        Returns:
            結果のリスト
        """
        with self.db.get_connection() as conn:
            cursor = conn.execute(query, params or [])
            return [self._row_to_dict(row) for row in cursor.fetchall()]

    def execute_update(
        self,
        query: str,
        params: Optional[List[Any]] = None
    ) -> int:
        """
        カスタムクエリを実行（INSERT/UPDATE/DELETE用）

        Args:
            query: SQLクエリ
            params: クエリパラメータ

        Returns:
            影響を受けた行数
        """
        with self.db.get_connection() as conn:
            cursor = conn.execute(query, params or [])
            return cursor.rowcount
