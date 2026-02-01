/**
 * TODO Kanban Web システム設定ダイアログ
 *
 * データ初期化などのシステム設定を行うダイアログ。
 */

import { Dialog } from './Dialog';
import { post } from '../utils/api';

/**
 * SystemSettingsDialogのオプション
 */
export interface SystemSettingsDialogOptions {
  /** データ初期化成功時のコールバック */
  onResetSuccess?: () => void;
  /** ダイアログ閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * システム設定ダイアログクラス
 */
export class SystemSettingsDialog {
  private options: SystemSettingsDialogOptions;
  private dialog: Dialog | null = null;
  private confirmInput: HTMLInputElement | null = null;
  private resetButton: HTMLButtonElement | null = null;
  private errorContainer: HTMLElement | null = null;

  /**
   * コンストラクタ
   *
   * @param options - ダイアログオプション
   */
  constructor(options: SystemSettingsDialogOptions = {}) {
    this.options = options;
  }

  /**
   * ダイアログを表示
   */
  show(): void {
    // ダイアログコンテンツを作成
    const content = this.createContent();

    // ダイアログを作成
    this.dialog = new Dialog({
      title: 'システム設定',
      content,
      size: 'sm',
      showCloseButton: true,
      buttons: [
        {
          label: '閉じる',
          onClick: () => {
            if (this.options.onClose) {
              this.options.onClose();
            }
          },
        },
      ],
      onClose: () => {
        if (this.options.onClose) {
          this.options.onClose();
        }
      },
    });

    this.dialog.show();
  }

  /**
   * ダイアログを閉じる
   */
  close(): void {
    this.dialog?.close();
  }

  /**
   * ダイアログコンテンツを作成
   *
   * @returns コンテンツ要素
   */
  private createContent(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'system-settings';

    // データ初期化セクション
    const resetSection = document.createElement('div');
    resetSection.className = 'system-settings__section';

    // セクションタイトル
    const sectionTitle = document.createElement('h4');
    sectionTitle.className = 'system-settings__section-title';
    sectionTitle.textContent = 'データ初期化';
    resetSection.appendChild(sectionTitle);

    // 説明文
    const description = document.createElement('p');
    description.className = 'system-settings__description';
    description.textContent = 'ログイン中ユーザーのデータのみ削除されます。タスク、タスクグループ、担当者マスタ、タスクセットが全て削除されます。この操作は取り消せません。';
    resetSection.appendChild(description);

    // 確認入力フォーム
    const formGroup = document.createElement('div');
    formGroup.className = 'form-group';

    const label = document.createElement('label');
    label.className = 'form-label';
    label.textContent = '確認のため「RESET」と入力してください';
    formGroup.appendChild(label);

    this.confirmInput = document.createElement('input');
    this.confirmInput.type = 'text';
    this.confirmInput.className = 'form-input';
    this.confirmInput.placeholder = 'RESET';
    this.confirmInput.dataset.testid = 'reset-confirm-input';
    this.confirmInput.addEventListener('input', () => this.updateResetButtonState());
    formGroup.appendChild(this.confirmInput);

    resetSection.appendChild(formGroup);

    // エラーメッセージ表示エリア
    this.errorContainer = document.createElement('div');
    this.errorContainer.className = 'system-settings__error';
    this.errorContainer.style.display = 'none';
    resetSection.appendChild(this.errorContainer);

    // 実行ボタン
    this.resetButton = document.createElement('button');
    this.resetButton.type = 'button';
    this.resetButton.className = 'btn btn--danger btn--block';
    this.resetButton.textContent = 'データを初期化する';
    this.resetButton.disabled = true;
    this.resetButton.dataset.testid = 'reset-button';
    this.resetButton.addEventListener('click', () => this.handleResetClick());
    resetSection.appendChild(this.resetButton);

    container.appendChild(resetSection);

    return container;
  }

  /**
   * 確認テキストに応じて実行ボタンの状態を更新
   */
  private updateResetButtonState(): void {
    if (this.confirmInput && this.resetButton) {
      this.resetButton.disabled = this.confirmInput.value !== 'RESET';
    }
  }

  /**
   * リセットボタンクリック時のハンドラ
   */
  private async handleResetClick(): Promise<void> {
    // 再確認ダイアログを表示
    const confirmed = await Dialog.confirm(
      '本当にデータを初期化しますか？\nこの操作は取り消せません。',
      'データ初期化の確認'
    );

    if (confirmed) {
      await this.executeReset();
    }
  }

  /**
   * データ初期化を実行
   */
  async executeReset(): Promise<void> {
    this.hideError();

    try {
      // API呼び出し
      await post('/system/reset');

      // 成功メッセージを表示
      await Dialog.alert('データが初期化されました。', '完了');

      // 成功コールバック
      if (this.options.onResetSuccess) {
        this.options.onResetSuccess();
      }

      // ダイアログを閉じる
      this.close();

    } catch (error) {
      console.error('データ初期化に失敗しました:', error);
      this.showError('データの初期化に失敗しました。');
    }
  }

  /**
   * エラーメッセージを表示
   *
   * @param message - エラーメッセージ
   */
  private showError(message: string): void {
    if (this.errorContainer) {
      this.errorContainer.textContent = message;
      this.errorContainer.style.display = 'block';
    }
  }

  /**
   * エラーメッセージを非表示
   */
  private hideError(): void {
    if (this.errorContainer) {
      this.errorContainer.style.display = 'none';
    }
  }
}

export default SystemSettingsDialog;
