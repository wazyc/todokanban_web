"""
営業日計算ユーティリティ

土日を除外した営業日ベースで日付計算を行う。
タスクセットテンプレートからタスクを一括作成する際に使用。

注意:
    - 祝日は考慮しない（将来的に祝日マスタ対応可能）
    - オフセット0の場合は週末でも基準日をそのまま返す
"""

from datetime import datetime, timedelta


def is_weekend(date: datetime) -> bool:
    """
    指定した日付が週末（土曜日または日曜日）かどうかを判定

    Args:
        date: 判定する日付

    Returns:
        週末の場合はTrue、平日の場合はFalse

    Examples:
        >>> is_weekend(datetime(2026, 1, 24))  # 土曜日
        True
        >>> is_weekend(datetime(2026, 1, 20))  # 火曜日
        False
    """
    day_of_week = date.weekday()  # 0: 月曜日, 6: 日曜日
    return day_of_week in [5, 6]  # 5: 土曜日, 6: 日曜日


def add_business_days(base_date: datetime, business_days: int) -> datetime:
    """
    基準日から指定した営業日数後/前の日付を計算

    土日を除外して計算（祝日は考慮しない）

    Args:
        base_date: 基準日
        business_days: 加算する営業日数（-99〜99の整数）
            - 0: 基準日をそのまま返す（週末でも可）
            - 正の値: 基準日から未来に向かって営業日を数える
            - 負の値: 基準日から過去に向かって営業日を数える

    Returns:
        計算後の日付（時刻は00:00:00にリセット）

    Raises:
        ValueError: 営業日数が-99〜99の範囲外の場合

    Examples:
        >>> # 基準日が平日の場合
        >>> add_business_days(datetime(2026, 1, 20), 5)  # 火曜日から5営業日後
        datetime(2026, 1, 27)  # 翌週火曜日

        >>> # 基準日が週末でオフセット0の場合
        >>> add_business_days(datetime(2026, 1, 24), 0)  # 土曜日からオフセット0
        datetime(2026, 1, 24)  # 土曜日のまま

        >>> # マイナスオフセットの場合
        >>> add_business_days(datetime(2026, 1, 20), -3)  # 火曜日から3営業日前
        datetime(2026, 1, 15)  # 前週木曜日
    """
    # 範囲チェック
    if business_days < -99 or business_days > 99:
        raise ValueError('営業日数は-99から99の範囲で指定してください')

    # 日付をコピーして時刻をリセット
    result = datetime(base_date.year, base_date.month, base_date.day)

    # オフセット0の場合は基準日をそのまま返す（週末でも可）
    if business_days == 0:
        return result

    # プラスオフセット：未来に向かって営業日を数える
    if business_days > 0:
        remaining_days = business_days

        while remaining_days > 0:
            result += timedelta(days=1)

            # 週末でなければ営業日としてカウント
            if not is_weekend(result):
                remaining_days -= 1

    # マイナスオフセット：過去に向かって営業日を数える
    else:
        remaining_days = abs(business_days)

        while remaining_days > 0:
            result -= timedelta(days=1)

            # 週末でなければ営業日としてカウント
            if not is_weekend(result):
                remaining_days -= 1

    return result


def count_business_days(start_date: datetime, end_date: datetime) -> int:
    """
    2つの日付間の営業日数を計算

    土日を除外してカウント（祝日は考慮しない）
    開始日・終了日ともに含めてカウントする。

    Args:
        start_date: 開始日
        end_date: 終了日

    Returns:
        営業日数

    Raises:
        ValueError: 開始日が終了日より後の場合

    Examples:
        >>> # 2026/01/20（火）から2026/01/27（火）まで
        >>> count_business_days(datetime(2026, 1, 20), datetime(2026, 1, 27))
        6  # 6営業日
    """
    # 日付をコピーして時刻をリセット
    start = datetime(start_date.year, start_date.month, start_date.day)
    end = datetime(end_date.year, end_date.month, end_date.day)

    if start > end:
        raise ValueError('開始日は終了日より前である必要があります')

    count = 0
    current = start

    while current <= end:
        if not is_weekend(current):
            count += 1
        current += timedelta(days=1)

    return count
