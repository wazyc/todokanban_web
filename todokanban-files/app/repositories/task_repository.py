"""
タスクリポジトリ

タスクに関するデータアクセスを提供する。
"""

from datetime import date
from typing import Any, Dict, List, Optional

from app.database.connection import DatabaseConnection
from app.repositories.base import BaseRepository


class TaskRepository(BaseRepository):
    """
    タスクリポジトリ

    タスクテーブルへのデータアクセスを提供する。
    全ての操作でuser_idによるデータ分離を行う。

    使用例:
        db = DatabaseConnection('/path/to/db')
        repo = TaskRepository(db)
        tasks = repo.find_by_user_id(user_id=1)
    """

    # デフォルトのタスク色
    DEFAULT_COLOR = '#5B9BD5'

    def __init__(self, db: DatabaseConnection):
        """
        TaskRepositoryを初期化

        Args:
            db: DatabaseConnectionインスタンス
        """
        super().__init__(db)
        self.table_name = 'tasks'
        self.primary_key = 'task_id'

    def create_task(
        self,
        user_id: int,
        group_id: int,
        task_name: str,
        work_date: str,
        description: Optional[str] = None,
        assignee: Optional[str] = None,
        color: Optional[str] = None
    ) -> int:
        """
        タスクを作成

        Args:
            user_id: ユーザーID
            group_id: グループID
            task_name: タスク名
            work_date: 作業日（YYYY-MM-DD形式）
            description: 説明（任意）
            assignee: 担当者（任意）
            color: 色（任意、デフォルト: #5B9BD5）

        Returns:
            作成されたタスクのID
        """
        return self.insert({
            'user_id': user_id,
            'group_id': group_id,
            'task_name': task_name,
            'work_date': work_date,
            'description': description,
            'assignee': assignee,
            'color': color or self.DEFAULT_COLOR
        })

    def find_by_user_id(
        self,
        user_id: int,
        status: Optional[str] = None,
        from_date: Optional[str] = None,
        to_date: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        ユーザーIDでタスクを検索

        Args:
            user_id: ユーザーID
            status: ステータスフィルタ（'pending', 'completed', または None=全て）
            from_date: 開始日（YYYY-MM-DD形式）
            to_date: 終了日（YYYY-MM-DD形式）

        Returns:
            タスクのリスト
        """
        query = "SELECT * FROM tasks WHERE user_id = ?"
        params: List[Any] = [user_id]

        if status:
            query += " AND status = ?"
            params.append(status)

        if from_date:
            query += " AND work_date >= ?"
            params.append(from_date)

        if to_date:
            query += " AND work_date <= ?"
            params.append(to_date)

        query += " ORDER BY work_date ASC, task_id ASC"

        return self.execute_query(query, params)

    def find_by_id_and_user(
        self,
        task_id: int,
        user_id: int
    ) -> Optional[Dict[str, Any]]:
        """
        タスクIDとユーザーIDでタスクを検索

        データ分離のため、タスクIDだけでなくユーザーIDも条件に含める。

        Args:
            task_id: タスクID
            user_id: ユーザーID

        Returns:
            タスク情報、見つからない場合はNone
        """
        return self.find_one_by({
            'task_id': task_id,
            'user_id': user_id
        })

    def find_by_group_id(
        self,
        group_id: int,
        user_id: int,
        status: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        グループIDでタスクを検索

        Args:
            group_id: グループID
            user_id: ユーザーID
            status: ステータスフィルタ（任意）

        Returns:
            タスクのリスト
        """
        query = "SELECT * FROM tasks WHERE group_id = ? AND user_id = ?"
        params: List[Any] = [group_id, user_id]

        if status:
            query += " AND status = ?"
            params.append(status)

        query += " ORDER BY work_date ASC, task_id ASC"

        return self.execute_query(query, params)

    def update_task(
        self,
        task_id: int,
        user_id: int,
        task_name: str,
        work_date: str,
        description: Optional[str] = None,
        assignee: Optional[str] = None,
        color: Optional[str] = None
    ) -> bool:
        """
        タスクを更新

        データ分離のため、user_idも条件に含める。

        Args:
            task_id: タスクID
            user_id: ユーザーID
            task_name: タスク名
            work_date: 作業日
            description: 説明
            assignee: 担当者
            color: 色

        Returns:
            更新成功時True、対象が存在しない場合False
        """
        query = """
            UPDATE tasks
            SET task_name = ?,
                work_date = ?,
                description = ?,
                assignee = ?,
                color = ?
            WHERE task_id = ? AND user_id = ?
        """
        affected = self.execute_update(query, [
            task_name,
            work_date,
            description,
            assignee,
            color or self.DEFAULT_COLOR,
            task_id,
            user_id
        ])
        return affected > 0

    def complete_task(
        self,
        task_id: int,
        user_id: int,
        completed_date: Optional[str] = None
    ) -> bool:
        """
        タスクを完了状態にする

        Args:
            task_id: タスクID
            user_id: ユーザーID
            completed_date: 完了日（指定しない場合は今日）

        Returns:
            更新成功時True、対象が存在しない場合False
        """
        if completed_date is None:
            completed_date = date.today().isoformat()

        query = """
            UPDATE tasks
            SET status = 'completed', completed_date = ?
            WHERE task_id = ? AND user_id = ?
        """
        affected = self.execute_update(query, [completed_date, task_id, user_id])
        return affected > 0

    def uncomplete_task(self, task_id: int, user_id: int) -> bool:
        """
        タスクを未完了状態に戻す

        Args:
            task_id: タスクID
            user_id: ユーザーID

        Returns:
            更新成功時True、対象が存在しない場合False
        """
        query = """
            UPDATE tasks
            SET status = 'pending', completed_date = NULL
            WHERE task_id = ? AND user_id = ?
        """
        affected = self.execute_update(query, [task_id, user_id])
        return affected > 0

    def update_completed_date(
        self,
        task_id: int,
        user_id: int,
        completed_date: str
    ) -> bool:
        """
        完了日を更新

        Args:
            task_id: タスクID
            user_id: ユーザーID
            completed_date: 完了日（YYYY-MM-DD形式）

        Returns:
            更新成功時True、対象が存在しない場合False
        """
        query = """
            UPDATE tasks
            SET completed_date = ?
            WHERE task_id = ? AND user_id = ? AND status = 'completed'
        """
        affected = self.execute_update(query, [completed_date, task_id, user_id])
        return affected > 0

    def delete_task(self, task_id: int, user_id: int) -> bool:
        """
        タスクを削除

        データ分離のため、user_idも条件に含める。

        Args:
            task_id: タスクID
            user_id: ユーザーID

        Returns:
            削除成功時True、対象が存在しない場合False
        """
        query = "DELETE FROM tasks WHERE task_id = ? AND user_id = ?"
        affected = self.execute_update(query, [task_id, user_id])
        return affected > 0

    def batch_create_tasks(
        self,
        user_id: int,
        group_id: int,
        tasks: List[Dict[str, Any]]
    ) -> List[int]:
        """
        複数タスクを一括作成

        Args:
            user_id: ユーザーID
            group_id: グループID
            tasks: タスクデータのリスト
                   各タスクは task_name, work_date が必須
                   description, assignee, color は任意

        Returns:
            作成されたタスクIDのリスト
        """
        task_ids = []

        for task_data in tasks:
            task_id = self.create_task(
                user_id=user_id,
                group_id=group_id,
                task_name=task_data['task_name'],
                work_date=task_data['work_date'],
                description=task_data.get('description'),
                assignee=task_data.get('assignee'),
                color=task_data.get('color')
            )
            task_ids.append(task_id)

        return task_ids

    def delete_all_by_user(self, user_id: int) -> int:
        """
        ユーザーの全タスクを削除

        データ初期化用のメソッド。

        Args:
            user_id: ユーザーID

        Returns:
            削除されたタスク数
        """
        query = "DELETE FROM tasks WHERE user_id = ?"
        return self.execute_update(query, [user_id])
