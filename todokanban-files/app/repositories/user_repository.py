"""
ユーザーリポジトリ

ユーザーに関するデータアクセスを提供する。
"""

from typing import Any, Dict, List, Optional
import bcrypt

from app.database.connection import DatabaseConnection
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository):
    """
    ユーザーリポジトリ

    ユーザーテーブルへのデータアクセスと認証機能を提供する。

    使用例:
        db = DatabaseConnection('/path/to/db')
        repo = UserRepository(db)
        user = repo.authenticate('admin', 'password')
    """

    def __init__(self, db: DatabaseConnection):
        """
        UserRepositoryを初期化

        Args:
            db: DatabaseConnectionインスタンス
        """
        super().__init__(db)
        self.table_name = 'users'
        self.primary_key = 'user_id'

    def find_by_login_id(self, login_id: str) -> Optional[Dict[str, Any]]:
        """
        ログインIDでユーザーを検索

        Args:
            login_id: ログインID

        Returns:
            ユーザー情報の辞書、見つからない場合はNone
        """
        return self.find_one_by({'login_id': login_id})

    def authenticate(self, login_id: str, password: str) -> Optional[Dict[str, Any]]:
        """
        ユーザー認証を行う

        Args:
            login_id: ログインID
            password: パスワード（平文）

        Returns:
            認証成功時はユーザー情報（password_hashを除く）、失敗時はNone
        """
        user = self.find_by_login_id(login_id)
        if user is None:
            return None

        # bcryptでパスワードを検証
        password_hash = user.get('password_hash', '')
        if not self._verify_password(password, password_hash):
            return None

        # password_hashを除いたユーザー情報を返す
        return self._remove_password_hash(user)

    def create_user(
        self,
        login_id: str,
        display_name: str,
        password: str,
        role: str = 'user'
    ) -> int:
        """
        新規ユーザーを作成

        Args:
            login_id: ログインID
            display_name: 表示名
            password: パスワード（平文）
            role: ロール（'admin' または 'user'）

        Returns:
            作成されたユーザーのID

        Raises:
            sqlite3.IntegrityError: 重複するlogin_idが存在する場合
        """
        password_hash = self._hash_password(password)

        return self.insert({
            'login_id': login_id,
            'display_name': display_name,
            'password_hash': password_hash,
            'role': role
        })

    def update_password(self, user_id: int, new_password: str) -> bool:
        """
        パスワードを更新

        Args:
            user_id: ユーザーID
            new_password: 新しいパスワード（平文）

        Returns:
            更新成功時はTrue、対象が存在しない場合はFalse
        """
        password_hash = self._hash_password(new_password)

        return self.update(user_id, {'password_hash': password_hash})

    def update_display_name(self, user_id: int, display_name: str) -> bool:
        """
        表示名を更新

        Args:
            user_id: ユーザーID
            display_name: 新しい表示名

        Returns:
            更新成功時はTrue、対象が存在しない場合はFalse
        """
        return self.update(user_id, {'display_name': display_name})

    def get_all_users(self) -> List[Dict[str, Any]]:
        """
        全ユーザーを取得（password_hashを除く）

        Returns:
            ユーザー情報のリスト（login_id順でソート）
        """
        users = self.execute_query(
            f"SELECT * FROM {self.table_name} ORDER BY login_id ASC"
        )

        # password_hashを除く
        return [self._remove_password_hash(user) for user in users]

    def update_last_access(self, user_id: int) -> bool:
        """
        最終利用日時を更新（日本時間）

        Args:
            user_id: ユーザーID

        Returns:
            更新成功時はTrue
        """
        from datetime import datetime
        
        # 日本時間の現在時刻を取得（Dockerコンテナのタイムゾーンが日本時間に設定されている）
        now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        
        query = f"""
            UPDATE {self.table_name}
            SET last_access_at = ?
            WHERE {self.primary_key} = ?
        """
        with self.db.get_connection() as conn:
            cursor = conn.execute(query, (now, user_id))
            return cursor.rowcount > 0

    def _hash_password(self, password: str) -> str:
        """
        パスワードをbcryptでハッシュ化

        Args:
            password: 平文パスワード

        Returns:
            ハッシュ化されたパスワード
        """
        salt = bcrypt.gensalt()
        hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
        return hashed.decode('utf-8')

    def _verify_password(self, password: str, password_hash: str) -> bool:
        """
        パスワードを検証

        Args:
            password: 平文パスワード
            password_hash: ハッシュ化されたパスワード

        Returns:
            検証成功時はTrue
        """
        try:
            return bcrypt.checkpw(
                password.encode('utf-8'),
                password_hash.encode('utf-8')
            )
        except (ValueError, TypeError):
            return False

    def _remove_password_hash(self, user: Dict[str, Any]) -> Dict[str, Any]:
        """
        ユーザー辞書からpassword_hashを除去

        Args:
            user: ユーザー情報の辞書

        Returns:
            password_hashを除いた辞書
        """
        result = dict(user)
        result.pop('password_hash', None)
        return result
