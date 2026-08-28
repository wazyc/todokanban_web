#!/bin/bash

# TODOkanban DBバックアップスクリプト
# DBファイルを14日分保持して自動バックアップ

# cronに登録（/etc/cron.d/）

set -e  # エラー発生時にスクリプトを停止

# ===== 設定項目（必要に応じて変更してください） =====

# プロジェクトルートパス
PROJECT_ROOT="/data/compose/todokanban"

# ログファイルパス
LOG_FILE="${PROJECT_ROOT}/logs/todokanban_backup.log"

# DBファイルパス
DB_FILE="${PROJECT_ROOT}/db/todokanban.db"

# バックアップ保存ディレクトリ
BACKUP_DIR="${PROJECT_ROOT}/db/backup"

# バックアップディレクトリの所有者（user:group形式）
BACKUP_DIR_OWNER="root:dev"

# バックアップディレクトリの権限（8進数表記、例: 755）
BACKUP_DIR_PERMS="775"

# バックアップファイルの所有者（user:group形式）
BACKUP_FILE_OWNER="root:dev"

# バックアップファイルの権限（8進数表記、例: 644）
BACKUP_FILE_PERMS="664"

# バックアップ保持期間（日数）
RETENTION_DAYS=14

# ===== 設定項目ここまで =====

# ログ関数
log() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo "${timestamp} $1" >> "$LOG_FILE"
    echo "${timestamp} $1"
}

# エラーログ関数
error_log() {
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo "${timestamp} ERROR: $1" >> "$LOG_FILE"
    echo "${timestamp} ERROR: $1" >&2
}

# バックアップディレクトリの作成
create_backup_dir() {
    mkdir -p "$BACKUP_DIR"
    if [ $? -ne 0 ]; then
        error_log "Failed to create backup directory: $BACKUP_DIR"
        exit 1
    fi

    # ディレクトリの所有者を設定
    chown "$BACKUP_DIR_OWNER" "$BACKUP_DIR"
    if [ $? -ne 0 ]; then
        error_log "Failed to set owner on backup directory: $BACKUP_DIR"
        exit 1
    fi

    # ディレクトリの権限を設定
    chmod "$BACKUP_DIR_PERMS" "$BACKUP_DIR"
    if [ $? -ne 0 ]; then
        error_log "Failed to set permissions on backup directory: $BACKUP_DIR"
        exit 1
    fi

    log "Backup directory created/verified: $BACKUP_DIR (owner: $BACKUP_DIR_OWNER, permissions: $BACKUP_DIR_PERMS)"
}

# 古いバックアップファイルの削除
cleanup_old_backups() {
    local cutoff_date=$(date -d "${RETENTION_DAYS} days ago" +%Y%m%d)
    local deleted_count=0

    log "Cleaning up backups older than ${cutoff_date}"

    # バックアップディレクトリ内のファイルをチェック
    for file in "$BACKUP_DIR"/todokanban.db_*; do
        if [ -f "$file" ]; then
            # ファイル名から日付を抽出（todokanban.db_YYYYMMDD 形式）
            local filename=$(basename "$file")
            local file_date=$(echo "$filename" | sed 's/todokanban\\.db_//')

            # 日付比較
            if [ "$file_date" -lt "$cutoff_date" ]; then
                rm -f "$file"
                if [ $? -eq 0 ]; then
                    log "Deleted old backup: $filename"
                    ((deleted_count++))
                else
                    error_log "Failed to delete old backup: $filename"
                fi
            fi
        fi
    done

    log "Cleanup completed. Deleted $deleted_count old backup files."
}

# メイン処理開始
log "====== todokanban DB Backup Started ======"

# バックアップディレクトリの作成
create_backup_dir

# DBファイルの存在チェック
if [ ! -f "$DB_FILE" ]; then
    error_log "Database file does not exist: $DB_FILE"
    exit 1
fi

# バックアップファイル名の作成
BACKUP_DATE=$(date +%Y%m%d)
BACKUP_FILE="${BACKUP_DIR}/todokanban.db_${BACKUP_DATE}"

# DBファイルのバックアップ
log "Creating backup: $BACKUP_FILE"
cp "$DB_FILE" "$BACKUP_FILE"
if [ $? -eq 0 ]; then
    log "Database backup succeeded: $BACKUP_FILE"
else
    error_log "Database backup failed"
    exit 1
fi

# バックアップファイルの所有者を設定
chown "$BACKUP_FILE_OWNER" "$BACKUP_FILE" 2>/dev/null || true

# バックアップファイルの権限を設定
chmod "$BACKUP_FILE_PERMS" "$BACKUP_FILE" 2>/dev/null || true

# 古いバックアップのクリーンアップ
cleanup_old_backups

# ログファイルの権限設定
chmod 666 "$LOG_FILE" 2>/dev/null || true

log "====== DB Backup Completed ======"
