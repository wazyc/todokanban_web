/**
 * DatePickerコンポーネントのテスト
 */

import { DatePicker, DatePickerOptions } from './DatePicker';

describe('DatePicker', () => {
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  describe('初期化', () => {
    test('DatePickerを作成できる', () => {
      const picker = new DatePicker({});
      const element = picker.render();
      container.appendChild(element);

      expect(element).toBeInstanceOf(HTMLElement);
      expect(element.querySelector('input[type="date"]')).toBeInTheDocument();
    });

    test('初期値を設定できる', () => {
      const picker = new DatePicker({
        value: '2026-02-01',
      });
      const element = picker.render();
      container.appendChild(element);

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.value).toBe('2026-02-01');
    });

    test('Dateオブジェクトで初期値を設定できる', () => {
      const picker = new DatePicker({
        value: new Date(2026, 1, 1), // 2026年2月1日
      });
      const element = picker.render();
      container.appendChild(element);

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.value).toBe('2026-02-01');
    });

    test('名前を設定できる', () => {
      const picker = new DatePicker({
        name: 'workDate',
      });
      const element = picker.render();

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.name).toBe('workDate');
    });

    test('IDを設定できる', () => {
      const picker = new DatePicker({
        id: 'date-input',
      });
      const element = picker.render();

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.id).toBe('date-input');
    });

    test('プレースホルダーを設定できる', () => {
      const picker = new DatePicker({
        placeholder: '日付を選択',
      });
      const element = picker.render();

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.placeholder).toBe('日付を選択');
    });

    test('必須項目として設定できる', () => {
      const picker = new DatePicker({
        required: true,
      });
      const element = picker.render();

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.required).toBe(true);
    });

    test('無効状態で設定できる', () => {
      const picker = new DatePicker({
        disabled: true,
      });
      const element = picker.render();

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.disabled).toBe(true);
    });

    test('最小日付を設定できる', () => {
      const picker = new DatePicker({
        min: '2026-01-01',
      });
      const element = picker.render();

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.min).toBe('2026-01-01');
    });

    test('最大日付を設定できる', () => {
      const picker = new DatePicker({
        max: '2026-12-31',
      });
      const element = picker.render();

      const input = element.querySelector('input') as HTMLInputElement;
      expect(input.max).toBe('2026-12-31');
    });
  });

  describe('値の取得と設定', () => {
    test('getValue()で値を取得できる', () => {
      const picker = new DatePicker({
        value: '2026-02-01',
      });
      picker.render();

      expect(picker.getValue()).toBe('2026-02-01');
    });

    test('getValueAsDate()でDateオブジェクトを取得できる', () => {
      const picker = new DatePicker({
        value: '2026-02-01',
      });
      picker.render();

      const date = picker.getValueAsDate();
      expect(date).toBeInstanceOf(Date);
      expect(date?.getFullYear()).toBe(2026);
      expect(date?.getMonth()).toBe(1); // 0-indexed
      expect(date?.getDate()).toBe(1);
    });

    test('値が未設定の場合getValueAsDate()はnullを返す', () => {
      const picker = new DatePicker({});
      picker.render();

      expect(picker.getValueAsDate()).toBeNull();
    });

    test('setValue()で値を設定できる', () => {
      const picker = new DatePicker({});
      const element = picker.render();
      container.appendChild(element);

      picker.setValue('2026-03-15');

      expect(picker.getValue()).toBe('2026-03-15');
    });

    test('setValue()でDateオブジェクトを設定できる', () => {
      const picker = new DatePicker({});
      const element = picker.render();
      container.appendChild(element);

      picker.setValue(new Date(2026, 2, 15)); // 2026年3月15日

      expect(picker.getValue()).toBe('2026-03-15');
    });

    test('clear()で値をクリアできる', () => {
      const picker = new DatePicker({
        value: '2026-02-01',
      });
      const element = picker.render();
      container.appendChild(element);

      picker.clear();

      expect(picker.getValue()).toBe('');
    });
  });

  describe('イベント', () => {
    test('onChange コールバックが呼ばれる', () => {
      const onChangeMock = jest.fn();
      const picker = new DatePicker({
        onChange: onChangeMock,
      });
      const element = picker.render();
      container.appendChild(element);

      const input = element.querySelector('input') as HTMLInputElement;
      input.value = '2026-02-15';
      input.dispatchEvent(new Event('change'));

      expect(onChangeMock).toHaveBeenCalledWith('2026-02-15');
    });
  });

  describe('スタイル', () => {
    test('デフォルトのクラスが適用される', () => {
      const picker = new DatePicker({});
      const element = picker.render();

      expect(element).toHaveClass('date-picker');
    });

    test('カスタムクラスを追加できる', () => {
      const picker = new DatePicker({
        className: 'custom-date-picker',
      });
      const element = picker.render();

      expect(element).toHaveClass('date-picker');
      expect(element).toHaveClass('custom-date-picker');
    });
  });

  describe('バリデーション', () => {
    test('isValid()で有効性を確認できる', () => {
      const picker = new DatePicker({
        required: true,
        value: '2026-02-01',
      });
      picker.render();

      expect(picker.isValid()).toBe(true);
    });

    test('必須で未入力の場合isValid()はfalseを返す', () => {
      const picker = new DatePicker({
        required: true,
      });
      picker.render();

      expect(picker.isValid()).toBe(false);
    });
  });
});
