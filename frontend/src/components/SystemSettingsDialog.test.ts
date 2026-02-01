/**
 * SystemSettingsDialogのテスト
 */

import { SystemSettingsDialog } from './SystemSettingsDialog';
import * as api from '../utils/api';

// モック設定
jest.mock('../utils/api');
const mockedApi = api as jest.Mocked<typeof api>;

describe('SystemSettingsDialog', () => {
  let dialog: SystemSettingsDialog;
  let onResetSuccess: jest.Mock;
  let onClose: jest.Mock;

  beforeEach(() => {
    // DOMをクリア
    document.body.innerHTML = '';
    
    // コールバックをモック
    onResetSuccess = jest.fn();
    onClose = jest.fn();
    
    // ダイアログを作成
    dialog = new SystemSettingsDialog({
      onResetSuccess,
      onClose,
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('表示', () => {
    test('ダイアログが正しく表示される', () => {
      dialog.show();
      
      // ダイアログが存在する
      expect(document.querySelector('.dialog')).not.toBeNull();
      
      // タイトルが正しい
      expect(document.querySelector('.dialog__title')?.textContent).toBe('システム設定');
    });

    test('データ初期化セクションが表示される', () => {
      dialog.show();
      
      // 説明文が存在する
      const description = document.querySelector('.system-settings__description');
      expect(description).not.toBeNull();
      expect(description?.textContent).toContain('ログイン中ユーザーのデータのみ削除');
      
      // 確認テキスト入力欄が存在する
      const confirmInput = document.querySelector('input[data-testid="reset-confirm-input"]') as HTMLInputElement;
      expect(confirmInput).not.toBeNull();
      expect(confirmInput.placeholder).toBe('RESET');
      
      // 実行ボタンが存在する（初期状態は無効）
      const resetButton = document.querySelector('button[data-testid="reset-button"]') as HTMLButtonElement;
      expect(resetButton).not.toBeNull();
      expect(resetButton.disabled).toBe(true);
    });
  });

  describe('確認テキスト入力', () => {
    test('RESETと入力すると実行ボタンが有効になる', () => {
      dialog.show();
      
      const confirmInput = document.querySelector('input[data-testid="reset-confirm-input"]') as HTMLInputElement;
      const resetButton = document.querySelector('button[data-testid="reset-button"]') as HTMLButtonElement;
      
      // 初期状態は無効
      expect(resetButton.disabled).toBe(true);
      
      // RESETと入力
      confirmInput.value = 'RESET';
      confirmInput.dispatchEvent(new Event('input'));
      
      // ボタンが有効になる
      expect(resetButton.disabled).toBe(false);
    });

    test('異なるテキストを入力しても実行ボタンは無効のまま', () => {
      dialog.show();
      
      const confirmInput = document.querySelector('input[data-testid="reset-confirm-input"]') as HTMLInputElement;
      const resetButton = document.querySelector('button[data-testid="reset-button"]') as HTMLButtonElement;
      
      // 異なるテキストを入力
      confirmInput.value = 'reset';  // 小文字
      confirmInput.dispatchEvent(new Event('input'));
      
      // ボタンは無効のまま
      expect(resetButton.disabled).toBe(true);
      
      // 別のテキスト
      confirmInput.value = 'RESE';
      confirmInput.dispatchEvent(new Event('input'));
      
      expect(resetButton.disabled).toBe(true);
    });
  });

  describe('データ初期化実行', () => {
    test('実行ボタンクリックで確認ダイアログが表示される', async () => {
      dialog.show();
      
      const confirmInput = document.querySelector('input[data-testid="reset-confirm-input"]') as HTMLInputElement;
      const resetButton = document.querySelector('button[data-testid="reset-button"]') as HTMLButtonElement;
      
      // RESETと入力
      confirmInput.value = 'RESET';
      confirmInput.dispatchEvent(new Event('input'));
      
      // ボタンをクリック
      resetButton.click();
      
      // 確認ダイアログが表示される
      await new Promise(resolve => setTimeout(resolve, 0));
      
      const confirmDialog = document.querySelectorAll('.dialog');
      expect(confirmDialog.length).toBeGreaterThan(1);  // システム設定ダイアログ + 確認ダイアログ
    });

    test('API呼び出しが成功するとコールバックが呼ばれる', async () => {
      // APIモック設定
      mockedApi.post.mockResolvedValueOnce({});
      
      dialog.show();
      
      const confirmInput = document.querySelector('input[data-testid="reset-confirm-input"]') as HTMLInputElement;
      
      // RESETと入力
      confirmInput.value = 'RESET';
      confirmInput.dispatchEvent(new Event('input'));
      
      // executeResetを呼び出し（非同期で実行開始）
      const resetPromise = dialog.executeReset();
      
      // Dialog.alertが表示されるまで待機（マイクロタスクキューを処理）
      await Promise.resolve();
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.post).toHaveBeenCalledWith('/system/reset');
      
      // 完了ダイアログが表示されている場合はOKをクリック
      const okButtons = document.querySelectorAll('.dialog__footer .btn--primary');
      okButtons.forEach(btn => (btn as HTMLButtonElement).click());
      
      // Promiseが解決されるのを待つ
      await resetPromise;
      
      // 成功コールバックが呼ばれた
      expect(onResetSuccess).toHaveBeenCalled();
    });

    test('API呼び出しが失敗するとエラーメッセージが表示される', async () => {
      // APIモック設定（エラー）
      mockedApi.post.mockRejectedValueOnce(new Error('API Error'));
      
      dialog.show();
      
      const confirmInput = document.querySelector('input[data-testid="reset-confirm-input"]') as HTMLInputElement;
      
      // RESETと入力
      confirmInput.value = 'RESET';
      confirmInput.dispatchEvent(new Event('input'));
      
      // executeResetを直接呼び出し
      await dialog.executeReset();
      
      // エラーメッセージが表示される
      const errorMessage = document.querySelector('.system-settings__error');
      expect(errorMessage).not.toBeNull();
    });
  });

  describe('ダイアログ終了', () => {
    test('閉じるボタンでダイアログが閉じる', () => {
      dialog.show();
      
      // 閉じるボタンをクリック
      const closeButton = document.querySelector('.dialog__close') as HTMLButtonElement;
      closeButton.click();
      
      // ダイアログが消える
      expect(document.querySelector('.dialog')).toBeNull();
      
      // コールバックが呼ばれる
      expect(onClose).toHaveBeenCalled();
    });
  });
});
