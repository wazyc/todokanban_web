/**
 * TODO Kanban Web 管理画面エントリーポイント
 *
 * 管理者によるユーザー管理機能を提供する。
 */

import './styles/admin.scss';

/** ユーザー情報の型定義 */
interface User {
  userId: number;
  loginId: string;
  displayName: string;
  role: string;
  lastAccessAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** APIレスポンスの型定義 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

// グローバル変数の型定義
declare global {
  interface Window {
    APP_ROOT: string;
    API_BASE: string;
  }
}

/**
 * API通信を行う
 *
 * @param endpoint - APIエンドポイント（API_BASEからの相対パス）
 * @param options - fetchオプション
 * @returns レスポンスデータ
 */
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${window.API_BASE}${endpoint}`;

  const defaultOptions: RequestInit = {
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'same-origin',
  };

  const mergedOptions = {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...options.headers,
    },
  };

  try {
    const response = await fetch(url, mergedOptions);
    const data = await response.json();

    // 認証エラーの場合はログイン画面にリダイレクト
    if (response.status === 401) {
      window.location.href = `/${window.APP_ROOT}/login`;
      return { success: false, error: { code: 'UNAUTHORIZED', message: '認証エラー' } };
    }

    return data;
  } catch (error) {
    console.error('API request error:', error);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: '通信エラーが発生しました',
      },
    };
  }
}

/**
 * 管理画面クラス
 *
 * ユーザー管理のUI操作を管理する。
 */
class AdminPage {
  private users: User[] = [];
  private currentPasswordUserId: number | null = null;
  private currentDeleteUserId: number | null = null;

  // DOM要素
  private addUserForm: HTMLFormElement | null = null;
  private usersTbody: HTMLElement | null = null;
  private emptyMessage: HTMLElement | null = null;
  private successMessage: HTMLElement | null = null;
  private successText: HTMLElement | null = null;
  private errorMessage: HTMLElement | null = null;
  private errorText: HTMLElement | null = null;
  private passwordModal: HTMLElement | null = null;
  private deleteModal: HTMLElement | null = null;

  /**
   * 管理画面を初期化
   */
  async init(): Promise<void> {
    console.log('管理画面を初期化しています...');

    // DOM要素を取得
    this.cacheDomElements();

    // イベントリスナーを設定
    this.setupEventListeners();

    // ユーザー一覧を取得
    await this.loadUsers();

    console.log('管理画面の初期化が完了しました');
  }

  /**
   * DOM要素をキャッシュ
   */
  private cacheDomElements(): void {
    this.addUserForm = document.getElementById('add-user-form') as HTMLFormElement;
    this.usersTbody = document.getElementById('users-tbody');
    this.emptyMessage = document.getElementById('empty-message');
    this.successMessage = document.getElementById('success-message');
    this.successText = document.getElementById('success-text');
    this.errorMessage = document.getElementById('error-message');
    this.errorText = document.getElementById('error-text');
    this.passwordModal = document.getElementById('password-modal');
    this.deleteModal = document.getElementById('delete-modal');
  }

  /**
   * イベントリスナーを設定
   */
  private setupEventListeners(): void {
    // ユーザー追加フォーム
    this.addUserForm?.addEventListener('submit', (e) => this.handleAddUser(e));

    // ログアウトボタン
    document.getElementById('logout-btn')?.addEventListener('click', () => this.handleLogout());

    // パスワード変更モーダル
    document.getElementById('password-modal-cancel')?.addEventListener('click', () => {
      this.hideModal(this.passwordModal);
    });
    document.getElementById('password-modal-submit')?.addEventListener('click', () => {
      this.handlePasswordChange();
    });

    // 削除確認モーダル
    document.getElementById('delete-modal-cancel')?.addEventListener('click', () => {
      this.hideModal(this.deleteModal);
    });
    document.getElementById('delete-modal-submit')?.addEventListener('click', () => {
      this.handleDeleteUser();
    });

    // モーダルの背景クリックで閉じる
    this.passwordModal?.addEventListener('click', (e) => {
      if (e.target === this.passwordModal) {
        this.hideModal(this.passwordModal);
      }
    });
    this.deleteModal?.addEventListener('click', (e) => {
      if (e.target === this.deleteModal) {
        this.hideModal(this.deleteModal);
      }
    });
  }

  /**
   * ユーザー一覧を読み込む
   */
  async loadUsers(): Promise<void> {
    const response = await apiRequest<{ users: User[] }>('/users');

    if (response.success && response.data) {
      this.users = response.data.users;
      this.renderUsers();
    } else {
      this.showError(response.error?.message || 'ユーザー一覧の取得に失敗しました');
    }
  }

  /**
   * ユーザー一覧を描画
   */
  private renderUsers(): void {
    if (!this.usersTbody) return;

    // テーブル内容をクリア
    this.usersTbody.innerHTML = '';

    if (this.users.length === 0) {
      if (this.emptyMessage) {
        this.emptyMessage.style.display = 'block';
      }
      return;
    }

    if (this.emptyMessage) {
      this.emptyMessage.style.display = 'none';
    }

    // ユーザー行を追加
    this.users.forEach((user) => {
      const row = this.createUserRow(user);
      this.usersTbody?.appendChild(row);
    });
  }

  /**
   * ユーザー行を作成
   *
   * @param user - ユーザー情報
   * @returns テーブル行要素
   */
  private createUserRow(user: User): HTMLTableRowElement {
    const row = document.createElement('tr');

    // ロールバッジのクラス
    const roleClass = user.role === 'admin' ? 'role-admin' : 'role-user';
    const roleLabel = user.role === 'admin' ? '管理者' : '一般ユーザー';

    // 作成日時をフォーマット
    const createdAt = this.formatDate(user.createdAt);

    // 最終利用日時をフォーマット
    const lastAccessAt = user.lastAccessAt ? this.formatDate(user.lastAccessAt) : '-';

    // 管理者以外の場合のみ操作ボタンを表示
    const actions =
      user.role === 'admin'
        ? '<span style="color: var(--text-muted);">-</span>'
        : `
            <button class="btn btn-secondary btn-small change-password-btn" data-user-id="${user.userId}" data-login-id="${user.loginId}">
              パスワード変更
            </button>
            <button class="btn btn-danger btn-small delete-user-btn" data-user-id="${user.userId}" data-login-id="${user.loginId}" data-display-name="${user.displayName}">
              削除
            </button>
          `;

    row.innerHTML = `
      <td>${this.escapeHtml(user.loginId)}</td>
      <td>${this.escapeHtml(user.displayName)}</td>
      <td><span class="role-badge ${roleClass}">${roleLabel}</span></td>
      <td>${createdAt}</td>
      <td>${lastAccessAt}</td>
      <td class="actions">${actions}</td>
    `;

    // パスワード変更ボタンのイベント
    const passwordBtn = row.querySelector('.change-password-btn');
    passwordBtn?.addEventListener('click', () => {
      this.showPasswordModal(user.userId, user.loginId);
    });

    // 削除ボタンのイベント
    const deleteBtn = row.querySelector('.delete-user-btn');
    deleteBtn?.addEventListener('click', () => {
      this.showDeleteModal(user.userId, user.loginId, user.displayName);
    });

    return row;
  }

  /**
   * ユーザー追加処理
   *
   * @param e - フォーム送信イベント
   */
  private async handleAddUser(e: Event): Promise<void> {
    e.preventDefault();
    this.hideMessages();

    const loginIdInput = document.getElementById('new-login-id') as HTMLInputElement;
    const displayNameInput = document.getElementById('new-display-name') as HTMLInputElement;
    const passwordInput = document.getElementById('new-password') as HTMLInputElement;

    const loginId = loginIdInput?.value.trim();
    const displayName = displayNameInput?.value.trim();
    const password = passwordInput?.value;

    if (!loginId || !displayName || !password) {
      this.showError('すべての項目を入力してください');
      return;
    }

    const response = await apiRequest<User>('/users', {
      method: 'POST',
      body: JSON.stringify({
        loginId,
        displayName,
        password,
      }),
    });

    if (response.success) {
      // フォームをクリア
      if (loginIdInput) loginIdInput.value = '';
      if (displayNameInput) displayNameInput.value = '';
      if (passwordInput) passwordInput.value = '';

      this.showSuccess('ユーザーを追加しました');
      await this.loadUsers();
    } else {
      this.showError(response.error?.message || 'ユーザーの追加に失敗しました');
    }
  }

  /**
   * パスワード変更モーダルを表示
   *
   * @param userId - ユーザーID
   * @param loginId - ログインID
   */
  private showPasswordModal(userId: number, loginId: string): void {
    this.currentPasswordUserId = userId;

    const userText = document.getElementById('password-modal-user');
    if (userText) {
      userText.textContent = `ユーザー: ${loginId}`;
    }

    const passwordInput = document.getElementById('modal-new-password') as HTMLInputElement;
    if (passwordInput) {
      passwordInput.value = '';
    }

    this.showModal(this.passwordModal);
  }

  /**
   * パスワード変更処理
   */
  private async handlePasswordChange(): Promise<void> {
    if (!this.currentPasswordUserId) return;

    const passwordInput = document.getElementById('modal-new-password') as HTMLInputElement;
    const newPassword = passwordInput?.value;

    if (!newPassword) {
      this.showError('新しいパスワードを入力してください');
      this.hideModal(this.passwordModal);
      return;
    }

    const response = await apiRequest(`/users/${this.currentPasswordUserId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ password: newPassword }),
    });

    this.hideModal(this.passwordModal);

    if (response.success) {
      this.showSuccess('パスワードを変更しました');
    } else {
      this.showError(response.error?.message || 'パスワードの変更に失敗しました');
    }
  }

  /**
   * 削除確認モーダルを表示
   *
   * @param userId - ユーザーID
   * @param loginId - ログインID
   * @param displayName - 表示名
   */
  private showDeleteModal(userId: number, loginId: string, displayName: string): void {
    this.currentDeleteUserId = userId;

    const userText = document.getElementById('delete-modal-user');
    if (userText) {
      userText.textContent = `${displayName} (${loginId}) を削除しますか？`;
    }

    this.showModal(this.deleteModal);
  }

  /**
   * ユーザー削除処理
   */
  private async handleDeleteUser(): Promise<void> {
    if (!this.currentDeleteUserId) return;

    const response = await apiRequest(`/users/${this.currentDeleteUserId}`, {
      method: 'DELETE',
    });

    this.hideModal(this.deleteModal);

    if (response.success) {
      this.showSuccess('ユーザーを削除しました');
      await this.loadUsers();
    } else {
      this.showError(response.error?.message || 'ユーザーの削除に失敗しました');
    }
  }

  /**
   * ログアウト処理
   */
  private async handleLogout(): Promise<void> {
    try {
      await fetch(`/${window.APP_ROOT}/api/auth/logout`, {
        method: 'POST',
        credentials: 'same-origin',
      });
      window.location.href = `/${window.APP_ROOT}/login`;
    } catch (error) {
      console.error('Logout error:', error);
      this.showError('ログアウトに失敗しました');
    }
  }

  /**
   * モーダルを表示
   *
   * @param modal - モーダル要素
   */
  private showModal(modal: HTMLElement | null): void {
    modal?.classList.add('show');
  }

  /**
   * モーダルを非表示
   *
   * @param modal - モーダル要素
   */
  private hideModal(modal: HTMLElement | null): void {
    modal?.classList.remove('show');
  }

  /**
   * 成功メッセージを表示
   *
   * @param message - メッセージ
   */
  private showSuccess(message: string): void {
    if (this.successText) {
      this.successText.textContent = message;
    }
    this.successMessage?.classList.add('show');

    // 3秒後に自動で非表示
    setTimeout(() => {
      this.successMessage?.classList.remove('show');
    }, 3000);
  }

  /**
   * エラーメッセージを表示
   *
   * @param message - メッセージ
   */
  private showError(message: string): void {
    if (this.errorText) {
      this.errorText.textContent = message;
    }
    this.errorMessage?.classList.add('show');
  }

  /**
   * メッセージを非表示
   */
  private hideMessages(): void {
    this.successMessage?.classList.remove('show');
    this.errorMessage?.classList.remove('show');
  }

  /**
   * HTMLエスケープ
   *
   * @param text - エスケープするテキスト
   * @returns エスケープされたテキスト
   */
  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * 日付をフォーマット
   *
   * @param dateString - 日付文字列
   * @returns フォーマットされた日付
   */
  private formatDate(dateString: string): string {
    // 'YYYY-MM-DD HH:MM:SS' 形式を想定
    const parts = dateString.split(' ');
    if (parts.length === 2) {
      return `${parts[0]} ${parts[1].substring(0, 5)}`;
    }
    return dateString;
  }
}

/**
 * 管理画面初期化
 */
function init(): void {
  console.log('TODO Kanban Web 管理画面を初期化しました');

  // DOMContentLoadedイベントで初期化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onDOMReady);
  } else {
    onDOMReady();
  }
}

/**
 * DOM準備完了時の処理
 */
function onDOMReady(): void {
  console.log('管理画面 DOM準備完了');

  const adminPage = new AdminPage();
  adminPage.init();
}

// 初期化実行
init();

// モジュールエクスポート（テスト用）
export { init, onDOMReady, AdminPage };
