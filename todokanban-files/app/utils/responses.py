"""
共通レスポンス形式

APIレスポンスの統一フォーマットを提供する。
"""

from typing import Any, Dict, List, Tuple

from flask import Response, jsonify


def success_response(data: Dict[str, Any], status_code: int = 200) -> Response:
    """
    成功レスポンスを作成

    Args:
        data: レスポンスデータ
        status_code: HTTPステータスコード（デフォルト: 200）

    Returns:
        Flaskレスポンスオブジェクト

    使用例:
        return success_response({'task': task_data})
        return success_response({'id': new_id}, status_code=201)
    """
    response = jsonify({
        'success': True,
        'data': data
    })
    response.status_code = status_code
    return response


def error_response(
    code: str,
    message: str,
    status_code: int = 400
) -> Tuple[Response, int]:
    """
    エラーレスポンスを作成

    Args:
        code: エラーコード（例: 'VALIDATION_ERROR'）
        message: エラーメッセージ
        status_code: HTTPステータスコード（デフォルト: 400）

    Returns:
        (Flaskレスポンスオブジェクト, ステータスコード) のタプル

    使用例:
        return error_response('NOT_FOUND', 'タスクが見つかりません', 404)
    """
    return jsonify({
        'success': False,
        'error': {
            'code': code,
            'message': message
        }
    }), status_code


def paginated_response(
    items: List[Dict[str, Any]],
    total: int,
    page: int,
    per_page: int,
    key: str = 'items'
) -> Response:
    """
    ページネーション付きレスポンスを作成

    Args:
        items: アイテムのリスト
        total: 総件数
        page: 現在のページ番号
        per_page: 1ページあたりの件数
        key: アイテムリストのキー名（デフォルト: 'items'）

    Returns:
        Flaskレスポンスオブジェクト

    使用例:
        return paginated_response(tasks, total=100, page=1, per_page=20, key='tasks')
    """
    # 総ページ数を計算（0件の場合は0ページ）
    total_pages = (total + per_page - 1) // per_page if total > 0 else 0

    response_data = {
        key: items,
        'pagination': {
            'total': total,
            'page': page,
            'perPage': per_page,
            'totalPages': total_pages
        }
    }

    return success_response(response_data)
