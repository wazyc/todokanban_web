#!/bin/bash
# TODO Kanban Web Dockerエントリーポイントスクリプト
#
# コンテナ起動時にマウントされたボリュームのパーミッションを修正し、
# appuserとしてアプリケーションを実行します。

set -e

# マウントされたディレクトリのパーミッション修正
# ボリュームマウントされたディレクトリをappuserが読み書きできるようにする

# ログディレクトリ（書き込み権限必要）
if [ -d "/app/logs" ]; then
    if [ "$(stat -c '%u' /app/logs)" != "$(id -u appuser)" ]; then
        echo "Fixing permissions for /app/logs..."
        chown -R appuser:appuser /app/logs 2>/dev/null || true
    fi
    chmod -R 755 /app/logs 2>/dev/null || true
fi

# DBディレクトリ（書き込み権限必要）
if [ -d "/app/db" ]; then
    if [ "$(stat -c '%u' /app/db)" != "$(id -u appuser)" ]; then
        echo "Fixing permissions for /app/db..."
        chown -R appuser:appuser /app/db 2>/dev/null || true
    fi
    chmod -R 755 /app/db 2>/dev/null || true
fi

# ソースコードディレクトリ（読み取り権限必要）
for dir in /app/app /app/templates /app/static /app/tests; do
    if [ -d "$dir" ]; then
        # 所有者の確認（マウントされている場合のみ修正）
        if [ "$(stat -c '%u' $dir)" != "$(id -u appuser)" ]; then
            echo "Fixing permissions for $dir..."
            chown -R appuser:appuser "$dir" 2>/dev/null || true
        fi
        # 読み取り権限を付与
        chmod -R 755 "$dir" 2>/dev/null || true
    fi
done

# gunicorn.conf.pyの読み取り権限を確認
if [ -f "/app/gunicorn.conf.py" ]; then
    chmod 644 /app/gunicorn.conf.py 2>/dev/null || true
fi

# appuserとしてコマンドを実行
exec gosu appuser "$@"
