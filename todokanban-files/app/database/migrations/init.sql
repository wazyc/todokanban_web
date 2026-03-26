-- データベース初期化SQL
-- TODO Kanban Web データベーススキーマ定義

-- ============================================================
-- テーブル作成
-- ============================================================

-- ユーザーテーブル
-- ユーザー情報を管理するテーブル
CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    login_id TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    last_access_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- タスクグループテーブル
-- タスクをグループ化して管理するためのテーブル
CREATE TABLE IF NOT EXISTS task_groups (
    group_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    group_name TEXT,
    created_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- タスクテーブル
-- 個々のタスク情報を管理するテーブル
CREATE TABLE IF NOT EXISTS tasks (
    task_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    group_id INTEGER NOT NULL,
    task_name TEXT NOT NULL,
    description TEXT,
    work_date DATE NOT NULL,
    assignee TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    completed_date DATE,
    color TEXT NOT NULL DEFAULT '#5B9BD5',
    display_order INTEGER,
    created_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (group_id) REFERENCES task_groups(group_id) ON DELETE CASCADE
);

-- 担当者マスタテーブル
-- 担当者の候補リストを管理するテーブル
-- タスクテーブルとは関連付けせず、入力補助用のマスタとして使用
CREATE TABLE IF NOT EXISTS assignee_master (
    assignee_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    assignee_name TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- タスクセットテーブル
-- タスクセットのヘッダー情報を管理するテーブル
CREATE TABLE IF NOT EXISTS task_sets (
    task_set_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    task_set_name TEXT NOT NULL,
    description TEXT,
    created_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- タスクセット明細テーブル
-- タスクセットに含まれる個々のタスク情報を管理するテーブル
CREATE TABLE IF NOT EXISTS task_set_items (
    task_set_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_set_id INTEGER NOT NULL,
    item_order INTEGER NOT NULL,
    task_name TEXT NOT NULL,
    description TEXT,
    days_offset INTEGER NOT NULL DEFAULT 0,
    color TEXT NOT NULL DEFAULT '#5B9BD5',
    created_at DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (task_set_id) REFERENCES task_sets(task_set_id) ON DELETE CASCADE
);

-- ============================================================
-- インデックス作成
-- ============================================================

-- ユーザーテーブルのインデックス
CREATE UNIQUE INDEX IF NOT EXISTS idx_login_id ON users(login_id);

-- タスクグループテーブルのインデックス
CREATE INDEX IF NOT EXISTS idx_task_groups_user_id ON task_groups(user_id);

-- タスクテーブルのインデックス
CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_group_id ON tasks(group_id);
CREATE INDEX IF NOT EXISTS idx_tasks_work_date ON tasks(work_date);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_user_status ON tasks(user_id, status);
-- タスク表示順序インデックス（かんばんモードでの並び替え用）
CREATE INDEX IF NOT EXISTS idx_tasks_user_date_order ON tasks(user_id, work_date, display_order);

-- 担当者マスタテーブルのインデックス
CREATE INDEX IF NOT EXISTS idx_assignee_user_id ON assignee_master(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_assignee_user_name ON assignee_master(user_id, assignee_name);

-- タスクセットテーブルのインデックス
CREATE INDEX IF NOT EXISTS idx_task_sets_user_id ON task_sets(user_id);

-- タスクセット明細テーブルのインデックス
CREATE INDEX IF NOT EXISTS idx_task_set_items_task_set_id ON task_set_items(task_set_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_task_set_items_task_set_order ON task_set_items(task_set_id, item_order);

-- ============================================================
-- トリガー作成
-- ============================================================

-- ユーザー更新日時自動更新トリガー
-- レコード更新時にupdated_atを自動更新する（日本時間）
CREATE TRIGGER IF NOT EXISTS update_user_timestamp
AFTER UPDATE ON users
FOR EACH ROW
BEGIN
    UPDATE users SET updated_at = datetime('now', 'localtime') WHERE user_id = NEW.user_id;
END;

-- タスクグループ更新日時自動更新トリガー
CREATE TRIGGER IF NOT EXISTS update_task_group_timestamp
AFTER UPDATE ON task_groups
FOR EACH ROW
BEGIN
    UPDATE task_groups SET updated_at = datetime('now', 'localtime') WHERE group_id = NEW.group_id;
END;

-- タスク更新日時自動更新トリガー
CREATE TRIGGER IF NOT EXISTS update_task_timestamp
AFTER UPDATE ON tasks
FOR EACH ROW
BEGIN
    UPDATE tasks SET updated_at = datetime('now', 'localtime') WHERE task_id = NEW.task_id;
END;

-- タスクセット更新日時自動更新トリガー
CREATE TRIGGER IF NOT EXISTS update_task_set_timestamp
AFTER UPDATE ON task_sets
FOR EACH ROW
BEGIN
    UPDATE task_sets SET updated_at = datetime('now', 'localtime') WHERE task_set_id = NEW.task_set_id;
END;

-- ============================================================
-- ビュー作成
-- ============================================================

-- タスクグループ完了状態ビュー
-- 各タスクグループの完了状態を算出するビュー
-- このビューを使用することで：
-- - グループの完了/未実施状態を判定
-- - グループ内の次回作業日を取得
-- - グループのソート処理を簡略化
CREATE VIEW IF NOT EXISTS v_task_group_status AS
SELECT
    tg.user_id,
    tg.group_id,
    tg.group_name,
    COUNT(t.task_id) AS total_tasks,
    SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS completed_tasks,
    CASE
        WHEN COUNT(t.task_id) = SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END)
        THEN 'completed'
        ELSE 'pending'
    END AS group_status,
    MIN(CASE WHEN t.status = 'pending' THEN t.work_date END) AS next_work_date
FROM
    task_groups tg
    LEFT JOIN tasks t ON tg.group_id = t.group_id AND tg.user_id = t.user_id
GROUP BY
    tg.user_id, tg.group_id, tg.group_name;

-- ============================================================
-- 初期データ
-- ============================================================

-- デフォルト管理者ユーザー作成（初回のみ）
-- パスワード: admin（実運用前に必ず変更すること）
-- ハッシュは bcrypt で生成: bcrypt.hashpw(b'admin', bcrypt.gensalt())
INSERT OR IGNORE INTO users (user_id, login_id, display_name, password_hash, role)
VALUES (1, 'admin', '管理者', '$2b$12$Ru6kntiTkEMtTsnkh69hReKedDXqIPEN5l761vhLDMyGl7gISvff.', 'admin');
