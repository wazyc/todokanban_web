# TODO Kanban Web Flaskアプリケーション用Dockerfile

FROM python:3.11-slim

# 作業ディレクトリの設定
WORKDIR /app

# システム依存関係のインストール
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Python依存関係のインストール
COPY config/requirements.txt /app/config/requirements.txt
RUN pip install --no-cache-dir --timeout 120 --retries 5 -r config/requirements.txt

# アプリケーションファイルのコピー
COPY . /app

# 必要なディレクトリの作成
RUN mkdir -p /app/db /app/logs

# 非rootユーザーの作成と切り替え
RUN useradd --create-home --shell /bin/bash appuser && \
    chown -R appuser:appuser /app
USER appuser

# ポートの公開
EXPOSE 5000

# 環境変数のデフォルト値
ENV FLASK_ENV=development
ENV FLASK_DEBUG=1
ENV PYTHONUNBUFFERED=1

# アプリケーションの起動
CMD ["python", "-m", "flask", "run", "--host=0.0.0.0", "--port=5000"]
