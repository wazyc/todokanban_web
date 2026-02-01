/**
 * TODO Kanban Web 日付選択コンポーネント
 *
 * 日付入力フィールドを提供する。
 */

/**
 * DatePickerのオプション
 */
export interface DatePickerOptions {
  /** 入力フィールドの名前 */
  name?: string;
  /** 入力フィールドのID */
  id?: string;
  /** 初期値（YYYY-MM-DD形式の文字列またはDateオブジェクト） */
  value?: string | Date;
  /** プレースホルダー */
  placeholder?: string;
  /** 必須項目かどうか */
  required?: boolean;
  /** 無効状態かどうか */
  disabled?: boolean;
  /** 最小日付（YYYY-MM-DD形式） */
  min?: string;
  /** 最大日付（YYYY-MM-DD形式） */
  max?: string;
  /** 追加のCSSクラス */
  className?: string;
  /** 値が変更された時のコールバック */
  onChange?: (value: string) => void;
}

/**
 * 日付をYYYY-MM-DD形式の文字列に変換
 *
 * @param date - 変換する日付
 * @returns YYYY-MM-DD形式の文字列
 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 日付選択コンポーネント
 *
 * ブラウザ標準のdate inputをラップしたコンポーネント。
 */
export class DatePicker {
  private options: DatePickerOptions;
  private containerEl: HTMLElement | null = null;
  private inputEl: HTMLInputElement | null = null;

  /**
   * コンストラクタ
   *
   * @param options - DatePickerオプション
   */
  constructor(options: DatePickerOptions = {}) {
    this.options = options;
  }

  /**
   * コンポーネントをレンダリング
   *
   * @returns レンダリングされた要素
   */
  render(): HTMLElement {
    // コンテナを作成
    this.containerEl = document.createElement('div');
    this.containerEl.className = 'date-picker';

    if (this.options.className) {
      this.containerEl.classList.add(this.options.className);
    }

    // 入力フィールドを作成
    this.inputEl = document.createElement('input');
    this.inputEl.type = 'date';
    this.inputEl.className = 'date-picker__input form-input';

    // オプションを適用
    if (this.options.name) {
      this.inputEl.name = this.options.name;
    }

    if (this.options.id) {
      this.inputEl.id = this.options.id;
    }

    if (this.options.value) {
      const value = this.options.value instanceof Date
        ? formatDate(this.options.value)
        : this.options.value;
      this.inputEl.value = value;
    }

    if (this.options.placeholder) {
      this.inputEl.placeholder = this.options.placeholder;
    }

    if (this.options.required) {
      this.inputEl.required = true;
    }

    if (this.options.disabled) {
      this.inputEl.disabled = true;
    }

    if (this.options.min) {
      this.inputEl.min = this.options.min;
    }

    if (this.options.max) {
      this.inputEl.max = this.options.max;
    }

    // イベントリスナーを設定
    this.inputEl.addEventListener('change', () => {
      if (this.options.onChange && this.inputEl) {
        this.options.onChange(this.inputEl.value);
      }
    });

    this.containerEl.appendChild(this.inputEl);

    return this.containerEl;
  }

  /**
   * 現在の値を取得（文字列）
   *
   * @returns YYYY-MM-DD形式の文字列
   */
  getValue(): string {
    return this.inputEl?.value ?? '';
  }

  /**
   * 現在の値をDateオブジェクトとして取得
   *
   * @returns Dateオブジェクト、または値が未設定の場合はnull
   */
  getValueAsDate(): Date | null {
    const value = this.getValue();
    if (!value) {
      return null;
    }

    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  /**
   * 値を設定
   *
   * @param value - 設定する値（YYYY-MM-DD形式の文字列またはDateオブジェクト）
   */
  setValue(value: string | Date): void {
    if (this.inputEl) {
      this.inputEl.value = value instanceof Date ? formatDate(value) : value;
    }
  }

  /**
   * 値をクリア
   */
  clear(): void {
    if (this.inputEl) {
      this.inputEl.value = '';
    }
  }

  /**
   * 有効性を確認
   *
   * @returns 有効ならtrue
   */
  isValid(): boolean {
    return this.inputEl?.checkValidity() ?? true;
  }

  /**
   * フォーカスを設定
   */
  focus(): void {
    this.inputEl?.focus();
  }

  /**
   * 無効状態を設定
   *
   * @param disabled - 無効にするかどうか
   */
  setDisabled(disabled: boolean): void {
    if (this.inputEl) {
      this.inputEl.disabled = disabled;
    }
  }

  /**
   * 入力フィールド要素を取得
   *
   * @returns 入力フィールド要素
   */
  getInputElement(): HTMLInputElement | null {
    return this.inputEl;
  }
}

export default DatePicker;
