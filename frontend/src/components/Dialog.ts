/**
 * TODO Kanban Web ダイアログコンポーネント
 *
 * モーダルダイアログを表示する共通コンポーネント。
 */

/**
 * ダイアログボタンの設定
 */
export interface DialogButton {
  /** ボタンラベル */
  label: string;
  /** プライマリボタン（青色） */
  primary?: boolean;
  /** 危険ボタン（赤色） */
  danger?: boolean;
  /** クリック時にダイアログを閉じるか（デフォルト: true） */
  closeOnClick?: boolean;
  /** クリック時のコールバック */
  onClick?: () => void;
}

/**
 * ダイアログのサイズ
 */
export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

/**
 * ダイアログのオプション
 */
export interface DialogOptions {
  /** ダイアログのタイトル */
  title: string;
  /** ダイアログのコンテンツ（文字列、HTML文字列、DOM要素） */
  content: string | HTMLElement;
  /** ボタンの設定（指定なしの場合は閉じるボタンのみ） */
  buttons?: DialogButton[];
  /** ダイアログのサイズ */
  size?: DialogSize;
  /** バックドロップクリックで閉じるか（デフォルト: false） */
  closeOnBackdrop?: boolean;
  /** 閉じるボタンを表示するか（デフォルト: true） */
  showCloseButton?: boolean;
  /** 閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * ダイアログクラス
 *
 * モーダルダイアログを管理する。
 */
export class Dialog {
  private options: DialogOptions;
  private backdropEl: HTMLElement | null = null;
  private dialogEl: HTMLElement | null = null;

  /**
   * コンストラクタ
   *
   * @param options - ダイアログオプション
   */
  constructor(options: DialogOptions) {
    this.options = {
      closeOnBackdrop: false,
      showCloseButton: true,
      ...options,
    };
  }

  /**
   * ダイアログを表示
   */
  show(): void {
    // バックドロップを作成
    this.backdropEl = document.createElement('div');
    this.backdropEl.className = 'dialog-backdrop';

    // バックドロップクリックのハンドラ
    if (this.options.closeOnBackdrop) {
      this.backdropEl.addEventListener('click', (e) => {
        if (e.target === this.backdropEl) {
          this.close();
        }
      });
    }

    // ダイアログ本体を作成
    this.dialogEl = document.createElement('div');
    this.dialogEl.className = 'dialog';

    // サイズクラスを追加
    if (this.options.size && this.options.size !== 'md') {
      this.dialogEl.classList.add(`dialog--${this.options.size}`);
    }

    // ヘッダーを作成
    const headerEl = document.createElement('div');
    headerEl.className = 'dialog__header';

    const titleEl = document.createElement('h3');
    titleEl.className = 'dialog__title';
    titleEl.textContent = this.options.title;
    headerEl.appendChild(titleEl);

    // 閉じるボタン
    if (this.options.showCloseButton) {
      const closeBtn = document.createElement('button');
      closeBtn.className = 'dialog__close';
      closeBtn.innerHTML = '&times;';
      closeBtn.type = 'button';
      closeBtn.addEventListener('click', () => this.close());
      headerEl.appendChild(closeBtn);
    }

    this.dialogEl.appendChild(headerEl);

    // ボディを作成
    const bodyEl = document.createElement('div');
    bodyEl.className = 'dialog__body';

    if (typeof this.options.content === 'string') {
      bodyEl.innerHTML = this.options.content;
    } else {
      bodyEl.appendChild(this.options.content);
    }

    this.dialogEl.appendChild(bodyEl);

    // フッターを作成（ボタンがある場合）
    if (this.options.buttons && this.options.buttons.length > 0) {
      const footerEl = document.createElement('div');
      footerEl.className = 'dialog__footer';

      for (const buttonConfig of this.options.buttons) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.textContent = buttonConfig.label;

        if (buttonConfig.primary) {
          button.classList.add('btn--primary');
        } else if (buttonConfig.danger) {
          button.classList.add('btn--danger');
        } else {
          button.classList.add('btn--secondary');
        }

        button.addEventListener('click', () => {
          if (buttonConfig.onClick) {
            buttonConfig.onClick();
          }
          // デフォルトでクリック後に閉じる
          if (buttonConfig.closeOnClick !== false) {
            this.close();
          }
        });

        footerEl.appendChild(button);
      }

      this.dialogEl.appendChild(footerEl);
    }

    // DOMに追加
    this.backdropEl.appendChild(this.dialogEl);
    document.body.appendChild(this.backdropEl);

    // フォーカスをダイアログに移動
    const firstButton = this.dialogEl.querySelector('button') as HTMLButtonElement | null;
    if (firstButton) {
      firstButton.focus();
    }
  }

  /**
   * ダイアログを閉じる
   */
  close(): void {
    if (this.backdropEl) {
      this.backdropEl.remove();
      this.backdropEl = null;
      this.dialogEl = null;
    }

    if (this.options.onClose) {
      this.options.onClose();
    }
  }

  /**
   * ダイアログのボディ要素を取得
   *
   * @returns ボディ要素
   */
  getBodyElement(): HTMLElement | null {
    return this.dialogEl?.querySelector('.dialog__body') ?? null;
  }

  /**
   * アラートダイアログを表示（静的メソッド）
   *
   * @param message - メッセージ
   * @param title - タイトル（デフォルト: 確認）
   * @returns 閉じられた時にresolveするPromise
   */
  static alert(message: string, title = '確認'): Promise<void> {
    return new Promise((resolve) => {
      const dialog = new Dialog({
        title,
        content: message,
        buttons: [
          {
            label: 'OK',
            primary: true,
            onClick: () => resolve(),
          },
        ],
        onClose: () => resolve(),
      });
      dialog.show();
    });
  }

  /**
   * 確認ダイアログを表示（静的メソッド）
   *
   * @param message - メッセージ
   * @param title - タイトル（デフォルト: 確認）
   * @returns OKならtrue、キャンセルならfalse
   */
  static confirm(message: string, title = '確認'): Promise<boolean> {
    return new Promise((resolve) => {
      let resolved = false;
      const dialog = new Dialog({
        title,
        content: message,
        buttons: [
          {
            label: 'OK',
            primary: true,
            onClick: () => {
              resolved = true;
              resolve(true);
            },
          },
          {
            label: 'キャンセル',
            onClick: () => {
              resolved = true;
              resolve(false);
            },
          },
        ],
        onClose: () => {
          if (!resolved) {
            resolve(false);
          }
        },
      });
      dialog.show();
    });
  }
}

export default Dialog;
