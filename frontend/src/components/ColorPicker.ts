/**
 * TODO Kanban Web カラー選択コンポーネント
 *
 * ドロップダウン形式でプリセットカラーから選択できるカラーピッカー。
 */

/**
 * プリセットカラーの定義
 */
export interface PresetColor {
  /** カラー名 */
  name: string;
  /** カラーコード（16進数） */
  color: string;
}

/**
 * プリセットカラー一覧
 *
 * 設計書で定義されたタスク用カラーパレット
 */
export const PRESET_COLORS: PresetColor[] = [
  { name: 'Blue', color: '#3b82f6' },
  { name: 'Green', color: '#10b981' },
  { name: 'Amber', color: '#f59e0b' },
  { name: 'Red', color: '#ef4444' },
  { name: 'Purple', color: '#8b5cf6' },
  { name: 'Pink', color: '#ec4899' },
  { name: 'Cyan', color: '#06b6d4' },
  { name: 'Lime', color: '#84cc16' },
  { name: 'Orange', color: '#f97316' },
  { name: 'Indigo', color: '#6366f1' },
  { name: 'Teal', color: '#14b8a6' },
  { name: 'Rose', color: '#f43f5e' },
];

/**
 * ColorPickerのオプション
 */
export interface ColorPickerOptions {
  /** フォーム送信用の名前 */
  name?: string;
  /** 初期値（カラーコード） */
  value?: string;
  /** 無効状態かどうか */
  disabled?: boolean;
  /** 追加のCSSクラス */
  className?: string;
  /** 値が変更された時のコールバック */
  onChange?: (value: string) => void;
}

/**
 * ドロップダウン形式のカラー選択コンポーネント
 *
 * プリセットカラーから色を選択できる。
 * トリガーボタンをクリックするとドロップダウンが開き、色を選択できる。
 */
export class ColorPicker {
  private options: ColorPickerOptions;
  private containerEl: HTMLElement | null = null;
  private triggerEl: HTMLButtonElement | null = null;
  private dropdownEl: HTMLElement | null = null;
  private hiddenInputEl: HTMLInputElement | null = null;
  private selectedColor: string = '';
  private disabled: boolean = false;
  private isOpen: boolean = false;
  private outsideClickHandler: ((e: MouseEvent) => void) | null = null;

  /**
   * コンストラクタ
   *
   * @param options - ColorPickerオプション
   */
  constructor(options: ColorPickerOptions = {}) {
    this.options = options;
    this.selectedColor = options.value ?? PRESET_COLORS[0].color;
    this.disabled = options.disabled ?? false;
  }

  /**
   * コンポーネントをレンダリング
   *
   * @returns レンダリングされた要素
   */
  render(): HTMLElement {
    // コンテナを作成
    this.containerEl = document.createElement('div');
    this.containerEl.className = 'color-picker';

    if (this.options.className) {
      this.containerEl.classList.add(this.options.className);
    }

    if (this.disabled) {
      this.containerEl.classList.add('color-picker--disabled');
    }

    // 隠しフィールドを作成（フォーム送信用）
    this.hiddenInputEl = document.createElement('input');
    this.hiddenInputEl.type = 'hidden';
    if (this.options.name) {
      this.hiddenInputEl.name = this.options.name;
    }
    this.hiddenInputEl.value = this.selectedColor;
    this.containerEl.appendChild(this.hiddenInputEl);

    // トリガーボタンを作成
    this.triggerEl = document.createElement('button');
    this.triggerEl.type = 'button';
    this.triggerEl.className = 'color-picker__trigger';
    this.triggerEl.style.backgroundColor = this.selectedColor;
    this.triggerEl.title = this.getColorName() || '色を選択';

    // ドロップダウンアイコン（▼）
    const iconSpan = document.createElement('span');
    iconSpan.className = 'color-picker__trigger-icon';
    iconSpan.innerHTML = '&#9662;';
    this.triggerEl.appendChild(iconSpan);

    this.triggerEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.disabled) {
        this.toggleDropdown();
      }
    });

    this.containerEl.appendChild(this.triggerEl);

    // ドロップダウンを作成
    this.dropdownEl = document.createElement('div');
    this.dropdownEl.className = 'color-picker__dropdown';

    const optionsContainer = document.createElement('div');
    optionsContainer.className = 'color-picker__options';

    for (const preset of PRESET_COLORS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'color-picker__option';
      button.style.backgroundColor = preset.color;
      button.dataset.color = preset.color;
      button.title = preset.name;

      // 選択状態の表示
      if (preset.color === this.selectedColor) {
        button.classList.add('color-picker__option--selected');
      }

      // クリックイベント
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectColor(preset.color);
        this.closeDropdown();
      });

      optionsContainer.appendChild(button);
    }

    this.dropdownEl.appendChild(optionsContainer);
    // ドロップダウンをbodyに追加（スクロールコンテナの影響を受けないように）
    document.body.appendChild(this.dropdownEl);

    // 外部クリックでドロップダウンを閉じる
    this.outsideClickHandler = (e: MouseEvent) => {
      if (this.containerEl && !this.containerEl.contains(e.target as Node)) {
        this.closeDropdown();
      }
    };
    document.addEventListener('click', this.outsideClickHandler);

    return this.containerEl;
  }

  /**
   * ドロップダウンを開閉
   */
  private toggleDropdown(): void {
    if (this.isOpen) {
      this.closeDropdown();
    } else {
      this.openDropdown();
    }
  }

  /**
   * ドロップダウンを開く
   */
  private openDropdown(): void {
    if (this.dropdownEl && this.triggerEl) {
      // トリガーボタンの位置を取得
      const rect = this.triggerEl.getBoundingClientRect();
      
      // ドロップダウンの位置を設定（position: fixed）
      this.dropdownEl.style.position = 'fixed';
      this.dropdownEl.style.top = `${rect.bottom + 4}px`;
      this.dropdownEl.style.left = `${rect.right - 160}px`; // ドロップダウンの幅を考慮して右寄せ
      
      this.dropdownEl.classList.add('color-picker__dropdown--open');
      this.isOpen = true;
    }
  }

  /**
   * ドロップダウンを閉じる
   */
  private closeDropdown(): void {
    if (this.dropdownEl) {
      this.dropdownEl.classList.remove('color-picker__dropdown--open');
      this.isOpen = false;
    }
  }

  /**
   * カラーを選択
   *
   * @param color - 選択するカラーコード
   */
  private selectColor(color: string): void {
    // 以前の選択を解除
    if (this.dropdownEl) {
      const prevSelected = this.dropdownEl.querySelector('.color-picker__option--selected');
      if (prevSelected) {
        prevSelected.classList.remove('color-picker__option--selected');
      }

      // 新しい選択を設定
      const newSelected = this.dropdownEl.querySelector(`[data-color="${color}"]`);
      if (newSelected) {
        newSelected.classList.add('color-picker__option--selected');
      }
    }

    this.selectedColor = color;

    // トリガーボタンの色を更新
    if (this.triggerEl) {
      this.triggerEl.style.backgroundColor = color;
      this.triggerEl.title = this.getColorName() || '色を選択';
    }

    if (this.hiddenInputEl) {
      this.hiddenInputEl.value = color;
    }

    if (this.options.onChange) {
      this.options.onChange(color);
    }
  }

  /**
   * 現在の値を取得
   *
   * @returns 選択されているカラーコード
   */
  getValue(): string {
    return this.selectedColor;
  }

  /**
   * 値を設定
   *
   * @param color - 設定するカラーコード
   */
  setValue(color: string): void {
    this.selectColor(color);
  }

  /**
   * 選択されているカラー名を取得
   *
   * @returns カラー名、または未知のカラーコードの場合はnull
   */
  getColorName(): string | null {
    const preset = PRESET_COLORS.find(p => p.color === this.selectedColor);
    return preset?.name ?? null;
  }

  /**
   * 無効状態を設定
   *
   * @param disabled - 無効にするかどうか
   */
  setDisabled(disabled: boolean): void {
    this.disabled = disabled;

    if (this.containerEl) {
      if (disabled) {
        this.containerEl.classList.add('color-picker--disabled');
        this.closeDropdown();
      } else {
        this.containerEl.classList.remove('color-picker--disabled');
      }
    }
  }

  /**
   * コンポーネントを破棄
   *
   * イベントリスナーをクリーンアップし、DOM要素を削除する
   */
  destroy(): void {
    if (this.outsideClickHandler) {
      document.removeEventListener('click', this.outsideClickHandler);
      this.outsideClickHandler = null;
    }
    // ドロップダウンをbodyから削除
    if (this.dropdownEl && this.dropdownEl.parentNode) {
      this.dropdownEl.parentNode.removeChild(this.dropdownEl);
    }
  }
}

export default ColorPicker;
