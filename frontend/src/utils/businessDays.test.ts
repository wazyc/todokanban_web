/**
 * 営業日計算ユーティリティのテスト
 */

import {
  isWeekend,
  addBusinessDays,
  countBusinessDays,
  getNextBusinessDay,
  getPreviousBusinessDay,
} from './businessDays';

describe('isWeekend', () => {
  test('土曜日はtrueを返す', () => {
    const saturday = new Date(2026, 0, 31); // 2026年1月31日は土曜日
    expect(isWeekend(saturday)).toBe(true);
  });

  test('日曜日はtrueを返す', () => {
    const sunday = new Date(2026, 1, 1); // 2026年2月1日は日曜日
    expect(isWeekend(sunday)).toBe(true);
  });

  test('月曜日はfalseを返す', () => {
    const monday = new Date(2026, 1, 2); // 2026年2月2日は月曜日
    expect(isWeekend(monday)).toBe(false);
  });

  test('金曜日はfalseを返す', () => {
    const friday = new Date(2026, 0, 30); // 2026年1月30日は金曜日
    expect(isWeekend(friday)).toBe(false);
  });
});

describe('addBusinessDays', () => {
  test('営業日を1日加算する', () => {
    const monday = new Date(2026, 1, 2); // 月曜日
    const result = addBusinessDays(monday, 1);
    expect(result.getDay()).toBe(2); // 火曜日
  });

  test('金曜日に1営業日加算すると月曜日になる', () => {
    const friday = new Date(2026, 0, 30); // 金曜日
    const result = addBusinessDays(friday, 1);
    expect(result.getDay()).toBe(1); // 月曜日
    expect(result.getDate()).toBe(2); // 2月2日
  });

  test('5営業日加算する（週末をスキップ）', () => {
    const monday = new Date(2026, 1, 2); // 2月2日月曜日
    const result = addBusinessDays(monday, 5);
    expect(result.getDay()).toBe(1); // 次の月曜日
    expect(result.getDate()).toBe(9); // 2月9日
  });

  test('負の日数で減算できる', () => {
    const wednesday = new Date(2026, 1, 4); // 水曜日
    const result = addBusinessDays(wednesday, -2);
    expect(result.getDay()).toBe(1); // 月曜日
  });
});

describe('countBusinessDays', () => {
  test('同じ日は1営業日', () => {
    const date = new Date(2026, 1, 2); // 月曜日
    expect(countBusinessDays(date, date)).toBe(1);
  });

  test('月曜から金曜は5営業日', () => {
    const monday = new Date(2026, 1, 2);
    const friday = new Date(2026, 1, 6);
    expect(countBusinessDays(monday, friday)).toBe(5);
  });

  test('土日を含む期間でも土日はカウントしない', () => {
    const friday = new Date(2026, 0, 30);
    const monday = new Date(2026, 1, 2);
    expect(countBusinessDays(friday, monday)).toBe(2); // 金曜と月曜
  });

  test('開始日が終了日より後の場合は0を返す', () => {
    const later = new Date(2026, 1, 10);
    const earlier = new Date(2026, 1, 5);
    expect(countBusinessDays(later, earlier)).toBe(0);
  });
});

describe('getNextBusinessDay', () => {
  test('平日はその日を返す', () => {
    const wednesday = new Date(2026, 1, 4);
    const result = getNextBusinessDay(wednesday);
    expect(result.getDate()).toBe(4);
  });

  test('土曜日は次の月曜日を返す', () => {
    const saturday = new Date(2026, 0, 31);
    const result = getNextBusinessDay(saturday);
    expect(result.getDay()).toBe(1); // 月曜日
    expect(result.getDate()).toBe(2);
  });

  test('日曜日は次の月曜日を返す', () => {
    const sunday = new Date(2026, 1, 1);
    const result = getNextBusinessDay(sunday);
    expect(result.getDay()).toBe(1); // 月曜日
    expect(result.getDate()).toBe(2);
  });
});

describe('getPreviousBusinessDay', () => {
  test('平日はその日を返す', () => {
    const wednesday = new Date(2026, 1, 4);
    const result = getPreviousBusinessDay(wednesday);
    expect(result.getDate()).toBe(4);
  });

  test('土曜日は前の金曜日を返す', () => {
    const saturday = new Date(2026, 0, 31);
    const result = getPreviousBusinessDay(saturday);
    expect(result.getDay()).toBe(5); // 金曜日
    expect(result.getDate()).toBe(30);
  });

  test('日曜日は前の金曜日を返す', () => {
    const sunday = new Date(2026, 1, 1);
    const result = getPreviousBusinessDay(sunday);
    expect(result.getDay()).toBe(5); // 金曜日
    expect(result.getDate()).toBe(30);
  });
});
