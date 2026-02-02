# TODO Kanban Web Flaskアプリケーション用Dockerfile

FROM python:3.11-slim

# 作業ディレクトリの設定
WORKDIR /app

# システム依存関係のインストール
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    tzdata \
    gosu \
    && rm -rf /var/lib/apt/lists/*

# タイムゾーンの設定
ENV TZ=Asia/Tokyo
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

# Python依存関係のインストール
COPY config/requirements.txt /app/config/requirements.txt
RUN pip install --no-cache-dir --timeout 120 --retries 5 -r config/requirements.txt

# アプリケーションファイルのコピー
COPY . /app

# 必要なディレクトリの作成
RUN mkdir -p /app/db /app/logs

# 非rootユーザーの作成
RUN groupadd -g 1000 appuser && \
    useradd -u 1000 -g 1000 --create-home --shell /bin/bash appuser && \
    chown -R appuser:appuser /app

# エントリーポイントスクリプトのコピーと実行権限付与
COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# ポートの公開
EXPOSE 5000

# 環境変数のデフォルト値
ENV FLASK_ENV=development
ENV FLASK_DEBUG=1
ENV PYTHONUNBUFFERED=1

# エントリーポイントとコマンドの設定
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["gunicorn", "--config", "gunicorn.conf.py", "app:application"]
