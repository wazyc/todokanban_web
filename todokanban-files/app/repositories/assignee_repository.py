"""
担当者マスタリポジトリ

担当者マスタ(assignee_master)テーブルへのアクセスを提供する。
"""

from typing import Any, Dict, List, Optional

from app.database.connection import DatabaseConnection
from app.repositories.base import BaseRepository


class AssigneeRepository(BaseRepository):
    """
    担当者マスタリポジトリ

    担当者マスタのCRUD操作を提供する。
    各ユーザーごとに担当者マスタを管理し、
    タスクの担当者入力補助として使用する。

    注意:
        - 同一ユーザー内で同名の担当者は登録不可（UNIQUE制約）
        - タスクの担当者との関連はなく、入力補助用マスタ
    """

    def __init__(self, db: DatabaseConnection):
        """
        AssigneeRepositoryを初期化

        Args:
            db: DatabaseConnectionインスタンス
        """
        super().__init__(db)
        self.table_name = 'assignee_master'
        self.primary_key = 'assignee_id'

    def find_by_user_id(self, user_id: int) -> List[Dict[str, Any]]:
        """
        ユーザーの担当者一覧を取得

        Args:
            user_id: ユーザーID

        Returns:
            担当者のリスト（担当者名順）
        """
        return self.find_by(
            conditions={'user_id': user_id},
            order_by='assignee_name ASC'
        )

    def find_by_id_and_user(
        self,
        assignee_id: int,
        user_id: int
    ) -> Optional[Dict[str, Any]]:
        """
        担当者IDとユーザーIDで担当者を取得

        Args:
            assignee_id: 担当者ID
            user_id: ユーザーID

        Returns:
            担当者情報、見つからない場合はNone
        """
        return self.find_one_by({
            'assignee_id': assignee_id,
            'user_id': user_id
        })

    def create(self, user_id: int, assignee_name: str) -> int:
        """
        担当者を作成

        Args:
            user_id: ユーザーID
            assignee_name: 担当者名

        Returns:
            作成された担当者ID

        Raises:
            sqlite3.IntegrityError: 同一ユーザー内で同名の担当者が存在する場合
        """
        return self.insert({
            'user_id': user_id,
            'assignee_name': assignee_name
        })

    def update(
        self,
        assignee_id: int,
        user_id: int,
        assignee_name: str
    ) -> bool:
        """
        担当者名を更新

        Args:
            assignee_id: 担当者ID
            user_id: ユーザーID
            assignee_name: 新しい担当者名

        Returns:
            更新された場合True、対象が存在しない場合False

        Raises:
            sqlite3.IntegrityError: 同一ユーザー内で同名の担当者が存在する場合
        """
        query = """
            UPDATE assignee_master
            SET assignee_name = ?
            WHERE assignee_id = ? AND user_id = ?
        """
        rows = self.execute_update(query, [assignee_name, assignee_id, user_id])
        return rows > 0

    def delete_by_id_and_user(self, assignee_id: int, user_id: int) -> bool:
        """
        担当者を削除

        Args:
            assignee_id: 担当者ID
            user_id: ユーザーID

        Returns:
            削除された場合True、対象が存在しない場合False
        """
        query = """
            DELETE FROM assignee_master
            WHERE assignee_id = ? AND user_id = ?
        """
        rows = self.execute_update(query, [assignee_id, user_id])
        return rows > 0

    def exists_by_name(self, user_id: int, assignee_name: str) -> bool:
        """
        担当者名が存在するか確認

        Args:
            user_id: ユーザーID
            assignee_name: 担当者名

        Returns:
            存在する場合True
        """
        result = self.find_one_by({
            'user_id': user_id,
            'assignee_name': assignee_name
        })
        return result is not None
