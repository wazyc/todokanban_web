"""
タスクグループリポジトリ

タスクグループに関するデータアクセスを提供する。
"""

from typing import Any, Dict, List, Optional

from app.database.connection import DatabaseConnection
from app.repositories.base import BaseRepository


class TaskGroupRepository(BaseRepository):
    """
    タスクグループリポジトリ

    タスクグループテーブルへのデータアクセスを提供する。
    全ての操作でuser_idによるデータ分離を行う。

    使用例:
        db = DatabaseConnection('/path/to/db')
        repo = TaskGroupRepository(db)
        groups = repo.find_by_user_id(user_id=1)
    """

    def __init__(self, db: DatabaseConnection):
        """
        TaskGroupRepositoryを初期化

        Args:
            db: DatabaseConnectionインスタンス
        """
        super().__init__(db)
        self.table_name = 'task_groups'
        self.primary_key = 'group_id'

    def create_group(
        self,
        user_id: int,
        group_name: Optional[str] = None
    ) -> int:
        """
        タスクグループを作成

        Args:
            user_id: ユーザーID
            group_name: グループ名（任意）

        Returns:
            作成されたグループのID
        """
        return self.insert({
            'user_id': user_id,
            'group_name': group_name
        })

    def find_by_user_id(self, user_id: int) -> List[Dict[str, Any]]:
        """
        ユーザーIDでグループを検索

        Args:
            user_id: ユーザーID

        Returns:
            グループのリスト
        """
        return self.find_by(
            conditions={'user_id': user_id},
            order_by='group_id ASC'
        )

    def find_by_id_and_user(
        self,
        group_id: int,
        user_id: int
    ) -> Optional[Dict[str, Any]]:
        """
        グループIDとユーザーIDでグループを検索

        データ分離のため、グループIDだけでなくユーザーIDも条件に含める。

        Args:
            group_id: グループID
            user_id: ユーザーID

        Returns:
            グループ情報、見つからない場合はNone
        """
        return self.find_one_by({
            'group_id': group_id,
            'user_id': user_id
        })

    def update_group_name(
        self,
        group_id: int,
        user_id: int,
        group_name: Optional[str]
    ) -> bool:
        """
        グループ名を更新

        データ分離のため、user_idも条件に含める。

        Args:
            group_id: グループID
            user_id: ユーザーID
            group_name: 新しいグループ名

        Returns:
            更新成功時True、対象が存在しない場合False
        """
        query = """
            UPDATE task_groups
            SET group_name = ?
            WHERE group_id = ? AND user_id = ?
        """
        affected = self.execute_update(query, [group_name, group_id, user_id])
        return affected > 0

    def delete_group(self, group_id: int, user_id: int) -> bool:
        """
        グループを削除

        データ分離のため、user_idも条件に含める。
        グループに紐づくタスクもカスケード削除される。

        Args:
            group_id: グループID
            user_id: ユーザーID

        Returns:
            削除成功時True、対象が存在しない場合False
        """
        query = """
            DELETE FROM task_groups
            WHERE group_id = ? AND user_id = ?
        """
        affected = self.execute_update(query, [group_id, user_id])
        return affected > 0

    def find_by_user_id_with_status(
        self,
        user_id: int,
        include_completed: bool = True
    ) -> List[Dict[str, Any]]:
        """
        ステータス情報付きでグループを取得

        v_task_group_statusビューを使用して、タスク数や完了状態を含めて取得する。

        Args:
            user_id: ユーザーID
            include_completed: 完了済みグループを含めるか

        Returns:
            グループのリスト（ステータス情報付き）
        """
        query = """
            SELECT
                group_id,
                user_id,
                group_name,
                total_tasks,
                completed_tasks,
                group_status,
                next_work_date
            FROM v_task_group_status
            WHERE user_id = ?
        """
        params = [user_id]

        if not include_completed:
            query += " AND group_status = 'pending'"

        query += " ORDER BY next_work_date ASC, group_id ASC"

        return self.execute_query(query, params)

    def count_pending_tasks(self, group_id: int, user_id: int) -> int:
        """
        グループ内の未完了タスク数を取得

        Args:
            group_id: グループID
            user_id: ユーザーID

        Returns:
            未完了タスク数
        """
        query = """
            SELECT COUNT(*) as count
            FROM tasks
            WHERE group_id = ? AND user_id = ? AND status = 'pending'
        """
        result = self.execute_query(query, [group_id, user_id])
        return result[0]['count'] if result else 0
