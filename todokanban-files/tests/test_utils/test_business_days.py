"""
営業日計算ユーティリティのテスト

is_weekend, add_business_days, count_business_days関数をテストする。
"""

import pytest
from datetime import datetime

from app.utils.business_days import is_weekend, add_business_days, count_business_days


class TestIsWeekend:
    """週末判定のテスト"""

    def test_weekday_monday(self):
        """月曜日は平日"""
        # 2026/01/19（月）
        assert not is_weekend(datetime(2026, 1, 19))

    def test_weekday_tuesday(self):
        """火曜日は平日"""
        # 2026/01/20（火）
        assert not is_weekend(datetime(2026, 1, 20))

    def test_weekday_wednesday(self):
        """水曜日は平日"""
        # 2026/01/21（水）
        assert not is_weekend(datetime(2026, 1, 21))

    def test_weekday_thursday(self):
        """木曜日は平日"""
        # 2026/01/22（木）
        assert not is_weekend(datetime(2026, 1, 22))

    def test_weekday_friday(self):
        """金曜日は平日"""
        # 2026/01/23（金）
        assert not is_weekend(datetime(2026, 1, 23))

    def test_saturday(self):
        """土曜日は週末"""
        # 2026/01/24（土）
        assert is_weekend(datetime(2026, 1, 24))

    def test_sunday(self):
        """日曜日は週末"""
        # 2026/01/25（日）
        assert is_weekend(datetime(2026, 1, 25))


class TestAddBusinessDays:
    """営業日加算のテスト"""

    def test_offset_zero_weekday(self):
        """オフセット0（平日）は基準日をそのまま返す"""
        base = datetime(2026, 1, 20)  # 火曜日
        result = add_business_days(base, 0)
        assert result == datetime(2026, 1, 20)

    def test_offset_zero_saturday(self):
        """オフセット0（土曜日）は週末でもそのまま返す"""
        base = datetime(2026, 1, 24)  # 土曜日
        result = add_business_days(base, 0)
        assert result == datetime(2026, 1, 24)

    def test_offset_zero_sunday(self):
        """オフセット0（日曜日）は週末でもそのまま返す"""
        base = datetime(2026, 1, 25)  # 日曜日
        result = add_business_days(base, 0)
        assert result == datetime(2026, 1, 25)

    def test_positive_offset_one(self):
        """+1営業日後を計算"""
        base = datetime(2026, 1, 20)  # 火曜日
        result = add_business_days(base, 1)
        assert result == datetime(2026, 1, 21)  # 水曜日

    def test_positive_offset_five(self):
        """+5営業日後（週をまたぐ）を計算"""
        base = datetime(2026, 1, 20)  # 火曜日
        result = add_business_days(base, 5)
        assert result == datetime(2026, 1, 27)  # 翌週火曜日

    def test_positive_offset_skip_weekend(self):
        """金曜日から+1営業日は週末をスキップして月曜日"""
        base = datetime(2026, 1, 23)  # 金曜日
        result = add_business_days(base, 1)
        assert result == datetime(2026, 1, 26)  # 月曜日

    def test_positive_offset_from_saturday(self):
        """土曜日から+1営業日は月曜日"""
        base = datetime(2026, 1, 24)  # 土曜日
        result = add_business_days(base, 1)
        assert result == datetime(2026, 1, 26)  # 月曜日

    def test_positive_offset_from_sunday(self):
        """日曜日から+1営業日は月曜日"""
        base = datetime(2026, 1, 25)  # 日曜日
        result = add_business_days(base, 1)
        assert result == datetime(2026, 1, 26)  # 月曜日

    def test_negative_offset_one(self):
        """−1営業日前を計算"""
        base = datetime(2026, 1, 21)  # 水曜日
        result = add_business_days(base, -1)
        assert result == datetime(2026, 1, 20)  # 火曜日

    def test_negative_offset_three(self):
        """−3営業日前を計算"""
        base = datetime(2026, 1, 20)  # 火曜日
        result = add_business_days(base, -3)
        assert result == datetime(2026, 1, 15)  # 前週木曜日

    def test_negative_offset_skip_weekend(self):
        """月曜日から−1営業日は週末をスキップして金曜日"""
        base = datetime(2026, 1, 26)  # 月曜日
        result = add_business_days(base, -1)
        assert result == datetime(2026, 1, 23)  # 金曜日

    def test_negative_offset_from_saturday(self):
        """土曜日から−1営業日は金曜日"""
        base = datetime(2026, 1, 24)  # 土曜日
        result = add_business_days(base, -1)
        assert result == datetime(2026, 1, 23)  # 金曜日

    def test_negative_offset_from_sunday(self):
        """日曜日から−1営業日は金曜日"""
        base = datetime(2026, 1, 25)  # 日曜日
        result = add_business_days(base, -1)
        assert result == datetime(2026, 1, 23)  # 金曜日

    def test_large_positive_offset(self):
        """大きなプラスオフセット（99営業日）"""
        base = datetime(2026, 1, 20)  # 火曜日
        result = add_business_days(base, 99)
        # 99営業日 = 19週 + 4日 = (19*7 + 4) = 137日後
        # 2026/1/20から99営業日後は2026/6/8（月曜日）
        assert result == datetime(2026, 6, 8)

    def test_large_negative_offset(self):
        """大きなマイナスオフセット（-99営業日）"""
        base = datetime(2026, 6, 8)  # 月曜日
        result = add_business_days(base, -99)
        assert result == datetime(2026, 1, 20)

    def test_out_of_range_positive(self):
        """100以上のオフセットはエラー"""
        base = datetime(2026, 1, 20)
        with pytest.raises(ValueError) as exc_info:
            add_business_days(base, 100)
        assert '営業日数は-99から99の範囲で指定してください' in str(exc_info.value)

    def test_out_of_range_negative(self):
        """-100以下のオフセットはエラー"""
        base = datetime(2026, 1, 20)
        with pytest.raises(ValueError) as exc_info:
            add_business_days(base, -100)
        assert '営業日数は-99から99の範囲で指定してください' in str(exc_info.value)

    def test_preserves_time_reset(self):
        """時刻情報はリセットされる"""
        base = datetime(2026, 1, 20, 14, 30, 45)
        result = add_business_days(base, 1)
        assert result.hour == 0
        assert result.minute == 0
        assert result.second == 0


class TestCountBusinessDays:
    """営業日数カウントのテスト"""

    def test_same_day(self):
        """同一日の場合は1営業日（平日の場合）"""
        start = datetime(2026, 1, 20)  # 火曜日
        end = datetime(2026, 1, 20)
        assert count_business_days(start, end) == 1

    def test_same_day_weekend(self):
        """同一日が週末の場合は0営業日"""
        start = datetime(2026, 1, 24)  # 土曜日
        end = datetime(2026, 1, 24)
        assert count_business_days(start, end) == 0

    def test_same_week(self):
        """同じ週内の営業日数（月〜金）"""
        start = datetime(2026, 1, 19)  # 月曜日
        end = datetime(2026, 1, 23)    # 金曜日
        assert count_business_days(start, end) == 5

    def test_across_weekend(self):
        """週末をまたぐ営業日数"""
        start = datetime(2026, 1, 20)  # 火曜日
        end = datetime(2026, 1, 27)    # 翌週火曜日
        assert count_business_days(start, end) == 6

    def test_full_week(self):
        """丸1週間の営業日数"""
        start = datetime(2026, 1, 19)  # 月曜日
        end = datetime(2026, 1, 25)    # 日曜日
        assert count_business_days(start, end) == 5

    def test_start_on_weekend(self):
        """開始日が週末の場合"""
        start = datetime(2026, 1, 24)  # 土曜日
        end = datetime(2026, 1, 26)    # 月曜日
        assert count_business_days(start, end) == 1

    def test_end_on_weekend(self):
        """終了日が週末の場合"""
        start = datetime(2026, 1, 23)  # 金曜日
        end = datetime(2026, 1, 25)    # 日曜日
        assert count_business_days(start, end) == 1

    def test_only_weekend_days(self):
        """土日のみの期間"""
        start = datetime(2026, 1, 24)  # 土曜日
        end = datetime(2026, 1, 25)    # 日曜日
        assert count_business_days(start, end) == 0

    def test_multiple_weeks(self):
        """複数週にわたる期間"""
        start = datetime(2026, 1, 20)  # 火曜日
        end = datetime(2026, 2, 3)     # 火曜日（2週後）
        # 1/20-1/23（4日）+ 1/26-1/30（5日）+ 2/2-2/3（2日）= 11日
        assert count_business_days(start, end) == 11

    def test_start_after_end_raises_error(self):
        """開始日が終了日より後の場合はエラー"""
        start = datetime(2026, 1, 25)
        end = datetime(2026, 1, 20)
        with pytest.raises(ValueError) as exc_info:
            count_business_days(start, end)
        assert '開始日は終了日より前である必要があります' in str(exc_info.value)

    def test_time_is_ignored(self):
        """時刻情報は無視される"""
        start = datetime(2026, 1, 20, 23, 59, 59)
        end = datetime(2026, 1, 21, 0, 0, 0)
        assert count_business_days(start, end) == 2
