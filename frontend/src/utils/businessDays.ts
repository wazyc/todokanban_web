/**
 * TODO Kanban Web 営業日計算ユーティリティ
 *
 * 営業日（土日を除く）の計算を行う。
 * 祝日は考慮しない。
 */

/**
 * 週末かどうかを判定
 *
 * @param date - 判定対象の日付
 * @returns 土曜日または日曜日の場合true
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;  // 0: 日曜, 6: 土曜
}

/**
 * 営業日を加算した日付を取得
 *
 * @param startDate - 開始日
 * @param days - 加算する営業日数（負数で減算）
 * @returns 加算後の日付
 */
export function addBusinessDays(startDate: Date, days: number): Date {
  const result = new Date(startDate);
  let remaining = Math.abs(days);
  const direction = days >= 0 ? 1 : -1;

  while (remaining > 0) {
    result.setDate(result.getDate() + direction);
    if (!isWeekend(result)) {
      remaining--;
    }
  }

  return result;
}

/**
 * 2つの日付間の営業日数を計算
 *
 * @param startDate - 開始日
 * @param endDate - 終了日
 * @returns 営業日数（開始日・終了日を含む）
 */
export function countBusinessDays(startDate: Date, endDate: Date): number {
  const start = new Date(startDate);
  const end = new Date(endDate);

  // 日付のみで比較するため時刻をリセット
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  if (start > end) {
    return 0;
  }

  let count = 0;
  const current = new Date(start);

  while (current <= end) {
    if (!isWeekend(current)) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }

  return count;
}

/**
 * 次の営業日を取得
 *
 * @param date - 基準日
 * @returns 次の営業日（基準日が営業日の場合は基準日自体）
 */
export function getNextBusinessDay(date: Date): Date {
  const result = new Date(date);
  
  while (isWeekend(result)) {
    result.setDate(result.getDate() + 1);
  }

  return result;
}

/**
 * 前の営業日を取得
 *
 * @param date - 基準日
 * @returns 前の営業日（基準日が営業日の場合は基準日自体）
 */
export function getPreviousBusinessDay(date: Date): Date {
  const result = new Date(date);
  
  while (isWeekend(result)) {
    result.setDate(result.getDate() - 1);
  }

  return result;
}
