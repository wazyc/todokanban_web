/**
 * TODO Kanban Web システム設定ダイアログ
 *
 * プロフィール編集とデータ初期化などのシステム設定を行うダイアログ。
 */

import { Dialog } from './Dialog';
import { post, put } from '../utils/api';

/**
 * SystemSettingsDialogのオプション
 */
export interface SystemSettingsDialogOptions {
  /** データ初期化成功時のコールバック */
  onResetSuccess?: () => void;
  /** 表示名変更成功時のコールバック */
  onDisplayNameChanged?: (newDisplayName: string) => void;
  /** ダイアログ閉じる時のコールバック */
  onClose?: () => void;
}

/**
 * システム設定ダイアログクラス
 */
export class SystemSettingsDialog {
  private options: SystemSettingsDialogOptions;
  private dialog: Dialog | null = null;
  
  // プロフィール編集用
  private displayNameInput: HTMLInputElement | null = null;
  private displayNameButton: HTMLButtonElement | null = null;
  private displayNameError: HTMLElement | null = null;
  private currentPasswordInput: HTMLInputElement | null = null;
  private newPasswordInput: HTMLInputElement | null = null;
  private confirmPasswordInput: HTMLInputElement | null = null;
  private passwordButton: HTMLButtonElement | null = null;
  private passwordError: HTMLElement | null = null;
  
  // データ初期化用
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
      title: '設定',
      content,
      size: 'md',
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

    // プロフィール設定セクション
    container.appendChild(this.createProfileSection());

    // セクション区切り
    const divider = document.createElement('hr');
    divider.className = 'system-settings__divider';
    container.appendChild(divider);

    // データ初期化セクション
    container.appendChild(this.createResetSection());

    return container;
  }

  /**
   * プロフィール設定セクションを作成
   */
  private createProfileSection(): HTMLElement {
    const section = document.createElement('div');
    section.className = 'system-settings__section';

    // セクションタイトル
    const sectionTitle = document.createElement('h4');
    sectionTitle.className = 'system-settings__section-title';
    sectionTitle.textContent = 'プロフィール設定';
    section.appendChild(sectionTitle);

    // 表示名変更フォーム
    section.appendChild(this.createDisplayNameForm());

    // パスワード変更フォーム
    section.appendChild(this.createPasswordForm());

    return section;
  }

  /**
   * 表示名変更フォームを作成
   */
  private createDisplayNameForm(): HTMLElement {
    const formContainer = document.createElement('div');
    formContainer.className = 'system-settings__form-block';

    // サブタイトル
    const subtitle = document.createElement('h5');
    subtitle.className = 'system-settings__subtitle';
    subtitle.textContent = '表示名の変更';
    formContainer.appendChild(subtitle);

    // 入力行
    const inputRow = document.createElement('div');
    inputRow.className = 'system-settings__input-row';

    // 入力フィールド
    const formGroup = document.createElement('div');
    formGroup.className = 'form-group system-settings__input-group';

    const label = document.createElement('label');
    label.className = 'form-label';
    label.textContent = '新しい表示名';
    formGroup.appendChild(label);

    this.displayNameInput = document.createElement('input');
    this.displayNameInput.type = 'text';
    this.displayNameInput.className = 'form-input';
    this.displayNameInput.placeholder = '新しい表示名を入力';
    this.displayNameInput.value = window.USER_INFO?.displayName || '';
    this.displayNameInput.dataset.testid = 'display-name-input';
    this.displayNameInput.addEventListener('input', () => this.updateDisplayNameButtonState());
    formGroup.appendChild(this.displayNameInput);

    inputRow.appendChild(formGroup);

    // 更新ボタン
    this.displayNameButton = document.createElement('button');
    this.displayNameButton.type = 'button';
    this.displayNameButton.className = 'btn btn--primary system-settings__action-btn';
    this.displayNameButton.textContent = '更新';
    this.displayNameButton.dataset.testid = 'display-name-button';
    this.displayNameButton.addEventListener('click', () => this.handleDisplayNameChange());
    inputRow.appendChild(this.displayNameButton);

    formContainer.appendChild(inputRow);

    // エラーメッセージ
    this.displayNameError = document.createElement('div');
    this.displayNameError.className = 'system-settings__error';
    this.displayNameError.style.display = 'none';
    formContainer.appendChild(this.displayNameError);

    return formContainer;
  }

  /**
   * パスワード変更フォームを作成
   */
  private createPasswordForm(): HTMLElement {
    const formContainer = document.createElement('div');
    formContainer.className = 'system-settings__form-block';

    // サブタイトル
    const subtitle = document.createElement('h5');
    subtitle.className = 'system-settings__subtitle';
    subtitle.textContent = 'パスワードの変更';
    formContainer.appendChild(subtitle);

    // 現在のパスワード
    const currentGroup = document.createElement('div');
    currentGroup.className = 'form-group';

    const currentLabel = document.createElement('label');
    currentLabel.className = 'form-label';
    currentLabel.textContent = '現在のパスワード';
    currentGroup.appendChild(currentLabel);

    this.currentPasswordInput = document.createElement('input');
    this.currentPasswordInput.type = 'password';
    this.currentPasswordInput.className = 'form-input';
    this.currentPasswordInput.placeholder = '現在のパスワード';
    this.currentPasswordInput.dataset.testid = 'current-password-input';
    this.currentPasswordInput.addEventListener('input', () => this.updatePasswordButtonState());
    currentGroup.appendChild(this.currentPasswordInput);

    formContainer.appendChild(currentGroup);

    // 新しいパスワード
    const newGroup = document.createElement('div');
    newGroup.className = 'form-group';

    const newLabel = document.createElement('label');
    newLabel.className = 'form-label';
    newLabel.textContent = '新しいパスワード';
    newGroup.appendChild(newLabel);

    this.newPasswordInput = document.createElement('input');
    this.newPasswordInput.type = 'password';
    this.newPasswordInput.className = 'form-input';
    this.newPasswordInput.placeholder = '新しいパスワード';
    this.newPasswordInput.dataset.testid = 'new-password-input';
    this.newPasswordInput.addEventListener('input', () => this.updatePasswordButtonState());
    newGroup.appendChild(this.newPasswordInput);

    formContainer.appendChild(newGroup);

    // 新しいパスワード（確認）
    const confirmGroup = document.createElement('div');
    confirmGroup.className = 'form-group';

    const confirmLabel = document.createElement('label');
    confirmLabel.className = 'form-label';
    confirmLabel.textContent = '新しいパスワード（確認）';
    confirmGroup.appendChild(confirmLabel);

    this.confirmPasswordInput = document.createElement('input');
    this.confirmPasswordInput.type = 'password';
    this.confirmPasswordInput.className = 'form-input';
    this.confirmPasswordInput.placeholder = '新しいパスワード（確認）';
    this.confirmPasswordInput.dataset.testid = 'confirm-password-input';
    this.confirmPasswordInput.addEventListener('input', () => this.updatePasswordButtonState());
    confirmGroup.appendChild(this.confirmPasswordInput);

    formContainer.appendChild(confirmGroup);

    // エラーメッセージ
    this.passwordError = document.createElement('div');
    this.passwordError.className = 'system-settings__error';
    this.passwordError.style.display = 'none';
    formContainer.appendChild(this.passwordError);

    // 変更ボタン
    this.passwordButton = document.createElement('button');
    this.passwordButton.type = 'button';
    this.passwordButton.className = 'btn btn--primary btn--block';
    this.passwordButton.textContent = 'パスワードを変更';
    this.passwordButton.disabled = true;
    this.passwordButton.dataset.testid = 'password-button';
    this.passwordButton.addEventListener('click', () => this.handlePasswordChange());
    formContainer.appendChild(this.passwordButton);

    return formContainer;
  }

  /**
   * データ初期化セクションを作成
   */
  private createResetSection(): HTMLElement {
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

    return resetSection;
  }

  /**
   * 表示名変更ボタンの状態を更新
   */
  private updateDisplayNameButtonState(): void {
    if (this.displayNameInput && this.displayNameButton) {
      const value = this.displayNameInput.value.trim();
      const currentValue = window.USER_INFO?.displayName || '';
      this.displayNameButton.disabled = !value || value === currentValue;
    }
  }

  /**
   * パスワード変更ボタンの状態を更新
   */
  private updatePasswordButtonState(): void {
    if (this.currentPasswordInput && this.newPasswordInput && this.confirmPasswordInput && this.passwordButton) {
      const current = this.currentPasswordInput.value;
      const newPw = this.newPasswordInput.value;
      const confirm = this.confirmPasswordInput.value;
      this.passwordButton.disabled = !current || !newPw || !confirm;
    }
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
   * 表示名変更処理
   */
  private async handleDisplayNameChange(): Promise<void> {
    this.hideDisplayNameError();

    if (!this.displayNameInput) return;

    const newDisplayName = this.displayNameInput.value.trim();
    if (!newDisplayName) {
      this.showDisplayNameError('表示名を入力してください');
      return;
    }

    try {
      this.displayNameButton!.disabled = true;
      this.displayNameButton!.textContent = '更新中...';

      await put('/profile', { displayName: newDisplayName });

      // グローバルのユーザー情報を更新
      if (window.USER_INFO) {
        window.USER_INFO.displayName = newDisplayName;
      }

      // コールバックを呼び出し
      if (this.options.onDisplayNameChanged) {
        this.options.onDisplayNameChanged(newDisplayName);
      }

      await Dialog.alert('表示名を変更しました。', '完了');

      this.updateDisplayNameButtonState();

    } catch (error) {
      console.error('表示名の変更に失敗しました:', error);
      this.showDisplayNameError('表示名の変更に失敗しました。');
    } finally {
      if (this.displayNameButton) {
        this.displayNameButton.textContent = '更新';
        this.updateDisplayNameButtonState();
      }
    }
  }

  /**
   * パスワード変更処理
   */
  private async handlePasswordChange(): Promise<void> {
    this.hidePasswordError();

    if (!this.currentPasswordInput || !this.newPasswordInput || !this.confirmPasswordInput) return;

    const currentPassword = this.currentPasswordInput.value;
    const newPassword = this.newPasswordInput.value;
    const confirmPassword = this.confirmPasswordInput.value;

    // バリデーション
    if (!currentPassword) {
      this.showPasswordError('現在のパスワードを入力してください');
      return;
    }
    if (!newPassword) {
      this.showPasswordError('新しいパスワードを入力してください');
      return;
    }
    if (newPassword !== confirmPassword) {
      this.showPasswordError('新しいパスワードが一致しません');
      return;
    }

    try {
      this.passwordButton!.disabled = true;
      this.passwordButton!.textContent = '変更中...';

      await put('/profile/password', {
        currentPassword,
        newPassword,
      });

      // 入力欄をクリア
      this.currentPasswordInput.value = '';
      this.newPasswordInput.value = '';
      this.confirmPasswordInput.value = '';

      await Dialog.alert('パスワードを変更しました。', '完了');

      this.updatePasswordButtonState();

    } catch (error: unknown) {
      console.error('パスワードの変更に失敗しました:', error);
      
      // APIエラーメッセージを取得
      let errorMessage = 'パスワードの変更に失敗しました。';
      if (error && typeof error === 'object' && 'message' in error) {
        errorMessage = (error as { message: string }).message;
      }
      this.showPasswordError(errorMessage);
    } finally {
      if (this.passwordButton) {
        this.passwordButton.textContent = 'パスワードを変更';
        this.updatePasswordButtonState();
      }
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
   * 表示名エラーを表示
   */
  private showDisplayNameError(message: string): void {
    if (this.displayNameError) {
      this.displayNameError.textContent = message;
      this.displayNameError.style.display = 'block';
    }
  }

  /**
   * 表示名エラーを非表示
   */
  private hideDisplayNameError(): void {
    if (this.displayNameError) {
      this.displayNameError.style.display = 'none';
    }
  }

  /**
   * パスワードエラーを表示
   */
  private showPasswordError(message: string): void {
    if (this.passwordError) {
      this.passwordError.textContent = message;
      this.passwordError.style.display = 'block';
    }
  }

  /**
   * パスワードエラーを非表示
   */
  private hidePasswordError(): void {
    if (this.passwordError) {
      this.passwordError.style.display = 'none';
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
