"""
タスクセットリポジトリ

タスクセット(task_sets)とタスクセット明細(task_set_items)テーブルへのアクセスを提供する。
"""

from typing import Any, Dict, List, Optional

from app.database.connection import DatabaseConnection
from app.repositories.base import BaseRepository


class TaskSetRepository(BaseRepository):
    """
    タスクセットリポジトリ

    タスクセットとその明細のCRUD操作を提供する。
    タスクセットはタスクを一括作成するためのテンプレート。

    注意:
        - タスクセットのヘッダーと明細は1対多の関係
        - 明細は順序番号（item_order）で管理
        - 削除時は明細も連動して削除（CASCADE）
    """

    def __init__(self, db: DatabaseConnection):
        """
        TaskSetRepositoryを初期化

        Args:
            db: DatabaseConnectionインスタンス
        """
        super().__init__(db)
        self.table_name = 'task_sets'
        self.primary_key = 'task_set_id'

    def find_by_user_id(self, user_id: int) -> List[Dict[str, Any]]:
        """
        ユーザーのタスクセット一覧を取得（明細なし）

        Args:
            user_id: ユーザーID

        Returns:
            タスクセットのリスト（作成日時順）
        """
        return self.find_by(
            conditions={'user_id': user_id},
            order_by='created_at DESC'
        )

    def find_by_id_and_user(
        self,
        task_set_id: int,
        user_id: int
    ) -> Optional[Dict[str, Any]]:
        """
        タスクセットIDとユーザーIDでタスクセットを取得（明細なし）

        Args:
            task_set_id: タスクセットID
            user_id: ユーザーID

        Returns:
            タスクセット情報、見つからない場合はNone
        """
        return self.find_one_by({
            'task_set_id': task_set_id,
            'user_id': user_id
        })

    def find_by_id_with_items(
        self,
        task_set_id: int,
        user_id: int
    ) -> Optional[Dict[str, Any]]:
        """
        タスクセットを明細付きで取得

        Args:
            task_set_id: タスクセットID
            user_id: ユーザーID

        Returns:
            タスクセット情報（itemsキーに明細リスト）、見つからない場合はNone
        """
        # タスクセットを取得
        task_set = self.find_by_id_and_user(task_set_id, user_id)
        if task_set is None:
            return None

        # 明細を取得
        items = self._find_items(task_set_id)
        task_set['items'] = items

        return task_set

    def _find_items(self, task_set_id: int) -> List[Dict[str, Any]]:
        """
        タスクセット明細を取得

        Args:
            task_set_id: タスクセットID

        Returns:
            明細のリスト（item_order順）
        """
        query = """
            SELECT
                task_set_item_id,
                task_set_id,
                item_order,
                task_name,
                description,
                days_offset,
                color,
                created_at
            FROM task_set_items
            WHERE task_set_id = ?
            ORDER BY item_order ASC
        """
        return self.execute_query(query, [task_set_id])

    def create(
        self,
        user_id: int,
        task_set_name: str,
        description: Optional[str],
        items: List[Dict[str, Any]]
    ) -> int:
        """
        タスクセットを作成

        Args:
            user_id: ユーザーID
            task_set_name: タスクセット名
            description: 説明
            items: 明細リスト（task_name, description, days_offset, colorを含む）

        Returns:
            作成されたタスクセットID
        """
        # タスクセットヘッダーを作成
        task_set_id = self.insert({
            'user_id': user_id,
            'task_set_name': task_set_name,
            'description': description
        })

        # 明細を作成
        for order, item in enumerate(items, start=1):
            self._insert_item(task_set_id, order, item)

        return task_set_id

    def _insert_item(
        self,
        task_set_id: int,
        item_order: int,
        item: Dict[str, Any]
    ) -> int:
        """
        タスクセット明細を挿入

        Args:
            task_set_id: タスクセットID
            item_order: 順序番号
            item: 明細データ

        Returns:
            作成された明細ID
        """
        query = """
            INSERT INTO task_set_items
                (task_set_id, item_order, task_name, description, days_offset, color)
            VALUES
                (?, ?, ?, ?, ?, ?)
        """
        with self.db.get_connection() as conn:
            cursor = conn.execute(query, [
                task_set_id,
                item_order,
                item['task_name'],
                item.get('description'),
                item.get('days_offset', 0),
                item.get('color', '#5B9BD5')
            ])
            return cursor.lastrowid or 0

    def update(
        self,
        task_set_id: int,
        user_id: int,
        task_set_name: str,
        description: Optional[str],
        items: List[Dict[str, Any]]
    ) -> bool:
        """
        タスクセットを更新

        Args:
            task_set_id: タスクセットID
            user_id: ユーザーID
            task_set_name: タスクセット名
            description: 説明
            items: 明細リスト

        Returns:
            更新された場合True、対象が存在しない場合False
        """
        # 存在確認
        existing = self.find_by_id_and_user(task_set_id, user_id)
        if existing is None:
            return False

        # ヘッダーを更新
        update_query = """
            UPDATE task_sets
            SET task_set_name = ?, description = ?
            WHERE task_set_id = ? AND user_id = ?
        """
        self.execute_update(update_query, [
            task_set_name,
            description,
            task_set_id,
            user_id
        ])

        # 既存の明細を削除
        delete_items_query = """
            DELETE FROM task_set_items
            WHERE task_set_id = ?
        """
        self.execute_update(delete_items_query, [task_set_id])

        # 新しい明細を挿入
        for order, item in enumerate(items, start=1):
            self._insert_item(task_set_id, order, item)

        return True

    def delete_by_id_and_user(self, task_set_id: int, user_id: int) -> bool:
        """
        タスクセットを削除

        明細はCASCADE削除により自動的に削除される。

        Args:
            task_set_id: タスクセットID
            user_id: ユーザーID

        Returns:
            削除された場合True、対象が存在しない場合False
        """
        query = """
            DELETE FROM task_sets
            WHERE task_set_id = ? AND user_id = ?
        """
        rows = self.execute_update(query, [task_set_id, user_id])
        return rows > 0
