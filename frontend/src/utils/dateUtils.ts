/**
 * 日付ユーティリティ
 *
 * 日本時間（JST）での日付処理を提供する。
 */

/**
 * 日付文字列（YYYY-MM-DD形式）を日本時間のDateオブジェクトに変換
 *
 * @param dateStr - 日付文字列（YYYY-MM-DD形式）
 * @returns Dateオブジェクト（日本時間）
 */
export function parseDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  // monthは0始まりなので-1する
  return new Date(year, month - 1, day);
}

/**
 * Dateオブジェクトを日付文字列（YYYY-MM-DD形式）に変換
 *
 * @param date - Dateオブジェクト
 * @returns 日付文字列（YYYY-MM-DD形式）
 */
export function formatDateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 日付文字列（YYYY-MM-DD形式）をMM/DD形式にフォーマット
 *
 * @param dateStr - 日付文字列（YYYY-MM-DD形式）
 * @returns フォーマット済み日付（MM/DD形式）
 */
export function formatDate(dateStr: string): string {
  const date = parseDate(dateStr);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}/${day}`;
}

/**
 * 日付文字列（YYYY-MM-DD形式）から曜日を取得
 *
 * @param dateStr - 日付文字列（YYYY-MM-DD形式）
 * @returns 曜日文字列
 */
export function getWeekday(dateStr: string): string {
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  const date = parseDate(dateStr);
  return weekdays[date.getDay()];
}

/**
 * 今日の日付を取得（日本時間）
 *
 * @returns 今日の日付
 */
export function getToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

/**
 * Dateオブジェクトを日付キー（YYYY-MM-DD形式）に変換
 *
 * @param date - Dateオブジェクト
 * @returns 日付キー（YYYY-MM-DD形式）
 */
export function formatDateKey(date: Date): string {
  return formatDateToISO(date);
}
