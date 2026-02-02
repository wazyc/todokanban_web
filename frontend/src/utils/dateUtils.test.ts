/**
 * 日付ユーティリティのテスト
 */

import {
  parseDate,
  formatDateToISO,
  formatDate,
  getWeekday,
  getToday,
  formatDateKey,
} from './dateUtils';

describe('parseDate', () => {
  test('YYYY-MM-DD形式の文字列をDateオブジェクトに変換できる', () => {
    const result = parseDate('2026-02-01');
    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(1); // 0始まりなので2月は1
    expect(result.getDate()).toBe(1);
  });

  test('日本時間として解釈される', () => {
    const result = parseDate('2026-02-01');
    // 時刻は設定されていないので0時0分0秒
    expect(result.getHours()).toBe(0);
    expect(result.getMinutes()).toBe(0);
    expect(result.getSeconds()).toBe(0);
  });
});

describe('formatDateToISO', () => {
  test('DateオブジェクトをYYYY-MM-DD形式に変換できる', () => {
    const date = new Date(2026, 1, 1); // 2026年2月1日
    expect(formatDateToISO(date)).toBe('2026-02-01');
  });

  test('1桁の月日は0埋めされる', () => {
    const date = new Date(2026, 0, 5); // 2026年1月5日
    expect(formatDateToISO(date)).toBe('2026-01-05');
  });
});

describe('formatDate', () => {
  test('YYYY-MM-DD形式の文字列をMM/DD形式に変換できる', () => {
    expect(formatDate('2026-02-01')).toBe('02/01');
  });

  test('1桁の月日は0埋めされる', () => {
    expect(formatDate('2026-01-05')).toBe('01/05');
  });
});

describe('getWeekday', () => {
  test('日曜日は「日」を返す', () => {
    expect(getWeekday('2026-02-01')).toBe('日');
  });

  test('月曜日は「月」を返す', () => {
    expect(getWeekday('2026-02-02')).toBe('月');
  });

  test('土曜日は「土」を返す', () => {
    expect(getWeekday('2026-01-31')).toBe('土');
  });
});

describe('getToday', () => {
  test('今日の日付を取得できる', () => {
    const today = getToday();
    expect(today).toBeInstanceOf(Date);
    expect(today.getHours()).toBe(0);
    expect(today.getMinutes()).toBe(0);
    expect(today.getSeconds()).toBe(0);
    expect(today.getMilliseconds()).toBe(0);
  });
});

describe('formatDateKey', () => {
  test('DateオブジェクトをYYYY-MM-DD形式に変換できる', () => {
    const date = new Date(2026, 1, 1); // 2026年2月1日
    expect(formatDateKey(date)).toBe('2026-02-01');
  });
});
