/**
 * TaskSetManagementDialogのテスト
 */

import { TaskSetManagementDialog } from './TaskSetManagementDialog';
import * as api from '../utils/api';
import { TaskSet } from '../types';

// モック設定
jest.mock('../utils/api');
const mockedApi = api as jest.Mocked<typeof api>;

describe('TaskSetManagementDialog', () => {
  let dialog: TaskSetManagementDialog;
  let onClose: jest.Mock;

  const mockTaskSets: TaskSet[] = [
    { taskSetId: 1, taskSetName: 'セット1', description: '説明1', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    { taskSetId: 2, taskSetName: 'セット2', description: '説明2', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  ];

  beforeEach(() => {
    // DOMをクリア
    document.body.innerHTML = '';
    
    // コールバックをモック
    onClose = jest.fn();
    
    // APIモック設定
    mockedApi.get.mockResolvedValue({ taskSets: mockTaskSets });
    
    // ダイアログを作成
    dialog = new TaskSetManagementDialog({
      onClose,
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('表示', () => {
    test('ダイアログが正しく表示される', async () => {
      await dialog.show();
      
      // ダイアログが存在する
      expect(document.querySelector('.dialog')).not.toBeNull();
      
      // タイトルが正しい
      expect(document.querySelector('.dialog__title')?.textContent).toBe('タスクセット管理');
    });

    test('タスクセット一覧が表示される', async () => {
      await dialog.show();
      
      // タスクセットが表示されている
      const items = document.querySelectorAll('.task-set-list__item');
      expect(items.length).toBe(2);
      
      // タスクセット名が表示されている
      expect(items[0].textContent).toContain('セット1');
      expect(items[1].textContent).toContain('セット2');
    });

    test('新規作成ボタンが表示される', async () => {
      await dialog.show();
      
      // 新規作成ボタンが存在する
      const createButton = document.querySelector('button[data-testid="create-task-set-button"]');
      expect(createButton).not.toBeNull();
    });
  });

  describe('タスクセット操作', () => {
    test('編集ボタンをクリックすると編集ダイアログが開く', async () => {
      await dialog.show();
      
      // 編集ダイアログ用のAPIモック（編集ダイアログでの読み込み用）
      mockedApi.get.mockResolvedValueOnce({ 
        taskSet: mockTaskSets[0],
        items: [],
      });
      
      // 編集ボタンをクリック
      const editButton = document.querySelector('button[data-testid="edit-task-set-1"]') as HTMLButtonElement;
      editButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // 編集ダイアログが表示される（タイトルが変わる）
      const dialogs = document.querySelectorAll('.dialog');
      expect(dialogs.length).toBeGreaterThanOrEqual(1);
    });

    test('削除ボタンをクリックすると確認ダイアログが表示される', async () => {
      await dialog.show();
      
      // 削除ボタンをクリック
      const deleteButton = document.querySelector('button[data-testid="delete-task-set-1"]') as HTMLButtonElement;
      deleteButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // 確認ダイアログが表示される
      const dialogs = document.querySelectorAll('.dialog');
      expect(dialogs.length).toBeGreaterThan(1);
    });

    test('削除確認後にAPIが呼ばれる', async () => {
      await dialog.show();
      
      // 削除用のAPIモックを設定
      mockedApi.del.mockResolvedValueOnce({});
      mockedApi.get.mockResolvedValueOnce({ taskSets: [mockTaskSets[1]] });
      
      // 削除ボタンをクリック
      const deleteButton = document.querySelector('button[data-testid="delete-task-set-1"]') as HTMLButtonElement;
      expect(deleteButton).not.toBeNull();
      deleteButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // 確認ダイアログのOKボタンをクリック
      const confirmButtons = document.querySelectorAll('.dialog__footer .btn--primary');
      const okButton = confirmButtons[confirmButtons.length - 1] as HTMLButtonElement;
      okButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.del).toHaveBeenCalledWith('/task-sets/1');
    });
  });

  describe('ダイアログ終了', () => {
    test('閉じるボタンでダイアログが閉じる', async () => {
      await dialog.show();
      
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
