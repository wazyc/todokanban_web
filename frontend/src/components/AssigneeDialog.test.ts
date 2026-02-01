/**
 * AssigneeDialogのテスト
 */

import { AssigneeDialog } from './AssigneeDialog';
import * as api from '../utils/api';
import { Assignee } from '../types';

// モック設定
jest.mock('../utils/api');
const mockedApi = api as jest.Mocked<typeof api>;

describe('AssigneeDialog', () => {
  let dialog: AssigneeDialog;
  let onClose: jest.Mock;

  const mockAssignees: Assignee[] = [
    { assigneeId: 1, assigneeName: '担当者1', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    { assigneeId: 2, assigneeName: '担当者2', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  ];

  beforeEach(() => {
    // DOMをクリア
    document.body.innerHTML = '';
    
    // コールバックをモック
    onClose = jest.fn();
    
    // APIモック設定
    mockedApi.get.mockResolvedValue({ assignees: mockAssignees });
    
    // ダイアログを作成
    dialog = new AssigneeDialog({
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
      expect(document.querySelector('.dialog__title')?.textContent).toBe('担当者マスタ');
    });

    test('担当者一覧が表示される', async () => {
      await dialog.show();
      
      // 担当者が表示されている
      const items = document.querySelectorAll('.assignee-list__item');
      expect(items.length).toBe(2);
      
      // 担当者名が表示されている
      expect(items[0].textContent).toContain('担当者1');
      expect(items[1].textContent).toContain('担当者2');
    });

    test('新規担当者追加フォームが表示される', async () => {
      await dialog.show();
      
      // 入力フィールドが存在する
      const input = document.querySelector('input[data-testid="new-assignee-input"]') as HTMLInputElement;
      expect(input).not.toBeNull();
      
      // 追加ボタンが存在する
      const addButton = document.querySelector('button[data-testid="add-assignee-button"]');
      expect(addButton).not.toBeNull();
    });
  });

  describe('担当者追加', () => {
    test('担当者名を入力して追加ボタンをクリックするとAPIが呼ばれる', async () => {
      mockedApi.post.mockResolvedValueOnce({ assignee: { assigneeId: 3, assigneeName: '新規担当者', userId: 1 } });
      mockedApi.get.mockResolvedValueOnce({ assignees: [...mockAssignees, { assigneeId: 3, assigneeName: '新規担当者', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' }] });
      
      await dialog.show();
      
      const input = document.querySelector('input[data-testid="new-assignee-input"]') as HTMLInputElement;
      const addButton = document.querySelector('button[data-testid="add-assignee-button"]') as HTMLButtonElement;
      
      // 担当者名を入力
      input.value = '新規担当者';
      input.dispatchEvent(new Event('input'));
      
      // 追加ボタンをクリック
      addButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.post).toHaveBeenCalledWith('/assignees', { assigneeName: '新規担当者' });
    });

    test('空の担当者名では追加ボタンが無効', async () => {
      await dialog.show();
      
      const addButton = document.querySelector('button[data-testid="add-assignee-button"]') as HTMLButtonElement;
      
      // 初期状態では無効
      expect(addButton.disabled).toBe(true);
    });
  });

  describe('担当者編集', () => {
    test('編集ボタンをクリックするとインライン編集モードになる', async () => {
      await dialog.show();
      
      // 編集ボタンをクリック
      const editButton = document.querySelector('button[data-testid="edit-assignee-1"]') as HTMLButtonElement;
      editButton.click();
      
      // 入力フィールドが表示される
      const editInput = document.querySelector('input[data-testid="edit-input-1"]') as HTMLInputElement;
      expect(editInput).not.toBeNull();
      expect(editInput.value).toBe('担当者1');
    });

    test('保存ボタンをクリックするとAPIが呼ばれる', async () => {
      mockedApi.put.mockResolvedValueOnce({});
      mockedApi.get.mockResolvedValueOnce({ assignees: mockAssignees });
      
      await dialog.show();
      
      // 編集ボタンをクリック
      const editButton = document.querySelector('button[data-testid="edit-assignee-1"]') as HTMLButtonElement;
      editButton.click();
      
      // 名前を変更
      const editInput = document.querySelector('input[data-testid="edit-input-1"]') as HTMLInputElement;
      editInput.value = '変更後の担当者';
      editInput.dispatchEvent(new Event('input'));
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-assignee-1"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.put).toHaveBeenCalledWith('/assignees/1', { assigneeName: '変更後の担当者' });
    });
  });

  describe('担当者削除', () => {
    test('削除ボタンをクリックするとAPIが呼ばれる', async () => {
      await dialog.show();
      
      // 削除用のAPIモックを設定
      mockedApi.del.mockResolvedValueOnce({});
      mockedApi.get.mockResolvedValueOnce({ assignees: [mockAssignees[1]] });
      
      // 削除ボタンをクリック
      const deleteButton = document.querySelector('button[data-testid="delete-assignee-1"]') as HTMLButtonElement;
      expect(deleteButton).not.toBeNull();
      deleteButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.del).toHaveBeenCalledWith('/assignees/1');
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
