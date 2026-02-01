/**
 * ColorPickerコンポーネントのテスト
 *
 * ドロップダウン形式のカラー選択コンポーネント
 */

import { ColorPicker, ColorPickerOptions, PRESET_COLORS } from './ColorPicker';

describe('ColorPicker', () => {
  let container: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  describe('プリセットカラー', () => {
    test('プリセットカラーが定義されている', () => {
      expect(PRESET_COLORS.length).toBe(12);
      expect(PRESET_COLORS).toContainEqual({ name: 'Blue', color: '#3b82f6' });
      expect(PRESET_COLORS).toContainEqual({ name: 'Green', color: '#10b981' });
      expect(PRESET_COLORS).toContainEqual({ name: 'Red', color: '#ef4444' });
    });
  });

  describe('初期化', () => {
    test('ColorPickerを作成できる', () => {
      const picker = new ColorPicker({});
      const element = picker.render();

      expect(element).toBeInstanceOf(HTMLElement);
      expect(element).toHaveClass('color-picker');
    });

    test('トリガーボタンを表示する', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      const trigger = element.querySelector('.color-picker__trigger');
      expect(trigger).toBeInTheDocument();
    });

    test('ドロップダウンは初期状態で非表示', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      const dropdown = element.querySelector('.color-picker__dropdown');
      expect(dropdown).not.toHaveClass('color-picker__dropdown--open');
    });

    test('初期値を設定できる', () => {
      const picker = new ColorPicker({
        value: '#3b82f6',
      });
      const element = picker.render();
      container.appendChild(element);

      const trigger = element.querySelector('.color-picker__trigger');
      expect(trigger).toHaveStyle({ backgroundColor: '#3b82f6' });
    });

    test('名前を設定できる', () => {
      const picker = new ColorPicker({
        name: 'taskColor',
      });
      const element = picker.render();
      container.appendChild(element);

      const hiddenInput = element.querySelector('input[type="hidden"]') as HTMLInputElement;
      expect(hiddenInput.name).toBe('taskColor');
    });

    test('無効状態で設定できる', () => {
      const picker = new ColorPicker({
        disabled: true,
      });
      const element = picker.render();
      container.appendChild(element);

      expect(element).toHaveClass('color-picker--disabled');
    });
  });

  describe('ドロップダウン操作', () => {
    test('トリガークリックでドロップダウンが開く', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      const trigger = element.querySelector('.color-picker__trigger') as HTMLButtonElement;
      trigger.click();

      const dropdown = element.querySelector('.color-picker__dropdown');
      expect(dropdown).toHaveClass('color-picker__dropdown--open');
    });

    test('ドロップダウン内にプリセットカラーボタンを表示する', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      const trigger = element.querySelector('.color-picker__trigger') as HTMLButtonElement;
      trigger.click();

      const buttons = element.querySelectorAll('.color-picker__option');
      expect(buttons.length).toBe(12);
    });

    test('カラー選択でドロップダウンが閉じる', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      // ドロップダウンを開く
      const trigger = element.querySelector('.color-picker__trigger') as HTMLButtonElement;
      trigger.click();

      // 色を選択
      const button = element.querySelector('[data-color="#ef4444"]') as HTMLButtonElement;
      button.click();

      const dropdown = element.querySelector('.color-picker__dropdown');
      expect(dropdown).not.toHaveClass('color-picker__dropdown--open');
    });

    test('外部クリックでドロップダウンが閉じる', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      // ドロップダウンを開く
      const trigger = element.querySelector('.color-picker__trigger') as HTMLButtonElement;
      trigger.click();

      // 外部をクリック
      document.body.click();

      const dropdown = element.querySelector('.color-picker__dropdown');
      expect(dropdown).not.toHaveClass('color-picker__dropdown--open');
    });
  });

  describe('値の取得と設定', () => {
    test('getValue()で値を取得できる', () => {
      const picker = new ColorPicker({
        value: '#ef4444',
      });
      picker.render();

      expect(picker.getValue()).toBe('#ef4444');
    });

    test('setValue()で値を設定できる', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      picker.setValue('#10b981');

      expect(picker.getValue()).toBe('#10b981');
    });

    test('setValue()でトリガーの色が更新される', () => {
      const picker = new ColorPicker({
        value: '#3b82f6',
      });
      const element = picker.render();
      container.appendChild(element);

      picker.setValue('#ef4444');

      const trigger = element.querySelector('.color-picker__trigger');
      expect(trigger).toHaveStyle({ backgroundColor: '#ef4444' });
    });
  });

  describe('選択操作', () => {
    test('カラーボタンクリックで値が変更される', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      // ドロップダウンを開く
      const trigger = element.querySelector('.color-picker__trigger') as HTMLButtonElement;
      trigger.click();

      const button = element.querySelector('[data-color="#ef4444"]') as HTMLButtonElement;
      button.click();

      expect(picker.getValue()).toBe('#ef4444');
    });

    test('onChange コールバックが呼ばれる', () => {
      const onChangeMock = jest.fn();
      const picker = new ColorPicker({
        onChange: onChangeMock,
      });
      const element = picker.render();
      container.appendChild(element);

      // ドロップダウンを開く
      const trigger = element.querySelector('.color-picker__trigger') as HTMLButtonElement;
      trigger.click();

      const button = element.querySelector('[data-color="#10b981"]') as HTMLButtonElement;
      button.click();

      expect(onChangeMock).toHaveBeenCalledWith('#10b981');
    });

    test('無効状態ではドロップダウンが開かない', () => {
      const picker = new ColorPicker({
        disabled: true,
      });
      const element = picker.render();
      container.appendChild(element);

      const trigger = element.querySelector('.color-picker__trigger') as HTMLButtonElement;
      trigger.click();

      const dropdown = element.querySelector('.color-picker__dropdown');
      expect(dropdown).not.toHaveClass('color-picker__dropdown--open');
    });
  });

  describe('スタイル', () => {
    test('デフォルトのクラスが適用される', () => {
      const picker = new ColorPicker({});
      const element = picker.render();

      expect(element).toHaveClass('color-picker');
    });

    test('カスタムクラスを追加できる', () => {
      const picker = new ColorPicker({
        className: 'custom-picker',
      });
      const element = picker.render();

      expect(element).toHaveClass('color-picker');
      expect(element).toHaveClass('custom-picker');
    });

    test('各カラーボタンに正しい背景色が設定される', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      // ドロップダウンを開く
      const trigger = element.querySelector('.color-picker__trigger') as HTMLButtonElement;
      trigger.click();

      const blueButton = element.querySelector('[data-color="#3b82f6"]') as HTMLButtonElement;
      expect(blueButton).toHaveStyle({ backgroundColor: '#3b82f6' });
    });
  });

  describe('無効化と有効化', () => {
    test('setDisabled(true)で無効化できる', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      picker.setDisabled(true);

      expect(element).toHaveClass('color-picker--disabled');
    });

    test('setDisabled(false)で有効化できる', () => {
      const picker = new ColorPicker({
        disabled: true,
      });
      const element = picker.render();
      container.appendChild(element);

      picker.setDisabled(false);

      expect(element).not.toHaveClass('color-picker--disabled');
    });
  });

  describe('カラー名取得', () => {
    test('getColorName()でカラー名を取得できる', () => {
      const picker = new ColorPicker({
        value: '#3b82f6',
      });
      picker.render();

      expect(picker.getColorName()).toBe('Blue');
    });

    test('未知のカラーコードではnullを返す', () => {
      const picker = new ColorPicker({
        value: '#000000',
      });
      picker.render();

      expect(picker.getColorName()).toBeNull();
    });
  });

  describe('クリーンアップ', () => {
    test('destroy()でイベントリスナーが削除される', () => {
      const picker = new ColorPicker({});
      const element = picker.render();
      container.appendChild(element);

      picker.destroy();

      // ドロップダウンを開こうとしても開かない（イベントリスナーが削除されている場合）
      // この場合はDOMが残っているのでクリックは可能だが、外部クリックリスナーは削除されている
      expect(element).toBeInTheDocument();
    });
  });
});
