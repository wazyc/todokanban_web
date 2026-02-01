/**
 * TaskSetEditDialogのテスト
 */

import { TaskSetEditDialog } from './TaskSetEditDialog';
import * as api from '../utils/api';
import { TaskSet, TaskSetItem } from '../types';

// モック設定
jest.mock('../utils/api');
const mockedApi = api as jest.Mocked<typeof api>;

describe('TaskSetEditDialog', () => {
  let dialog: TaskSetEditDialog;
  let onSave: jest.Mock;
  let onClose: jest.Mock;

  const mockTaskSet: TaskSet = {
    taskSetId: 1,
    taskSetName: 'テストセット',
    description: 'セットの説明',
    userId: 1,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };

  const mockItems: TaskSetItem[] = [
    { itemId: 1, taskSetId: 1, itemOrder: 1, taskName: 'タスク1', description: '', daysOffset: 0, color: '#3b82f6' },
    { itemId: 2, taskSetId: 1, itemOrder: 2, taskName: 'タスク2', description: '', daysOffset: 3, color: '#10b981' },
  ];

  beforeEach(() => {
    // DOMをクリア
    document.body.innerHTML = '';
    
    // コールバックをモック
    onSave = jest.fn();
    onClose = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('新規作成モード', () => {
    beforeEach(() => {
      dialog = new TaskSetEditDialog({
        onSave,
        onClose,
      });
    });

    test('ダイアログが正しく表示される', () => {
      dialog.show();
      
      // ダイアログが存在する
      expect(document.querySelector('.dialog')).not.toBeNull();
      
      // タイトルが正しい
      expect(document.querySelector('.dialog__title')?.textContent).toBe('タスクセット作成');
    });

    test('空のフォームが表示される', () => {
      dialog.show();
      
      // タスクセット名
      const nameInput = document.querySelector('input[name="taskSetName"]') as HTMLInputElement;
      expect(nameInput.value).toBe('');
      
      // アイテムリスト（空）
      const items = document.querySelectorAll('.task-set-item');
      expect(items.length).toBe(0);
    });

    test('アイテム追加ボタンでアイテムが追加される', () => {
      dialog.show();
      
      const addButton = document.querySelector('button[data-testid="add-item-button"]') as HTMLButtonElement;
      addButton.click();
      
      // アイテムが追加される
      const items = document.querySelectorAll('.task-set-item');
      expect(items.length).toBe(1);
    });
  });

  describe('編集モード', () => {
    beforeEach(() => {
      // 既存データを取得するAPIをモック
      mockedApi.get.mockResolvedValue({ 
        taskSet: mockTaskSet,
        items: mockItems,
      });
      
      dialog = new TaskSetEditDialog({
        taskSetId: 1,
        onSave,
        onClose,
      });
    });

    test('ダイアログが正しく表示される', async () => {
      await dialog.show();
      
      // ダイアログが存在する
      expect(document.querySelector('.dialog')).not.toBeNull();
      
      // タイトルが正しい
      expect(document.querySelector('.dialog__title')?.textContent).toBe('タスクセット編集');
    });

    test('既存データが読み込まれる', async () => {
      await dialog.show();
      
      // タスクセット名
      const nameInput = document.querySelector('input[name="taskSetName"]') as HTMLInputElement;
      expect(nameInput.value).toBe('テストセット');
      
      // 説明
      const descInput = document.querySelector('textarea[name="description"]') as HTMLTextAreaElement;
      expect(descInput.value).toBe('セットの説明');
      
      // アイテム
      const items = document.querySelectorAll('.task-set-item');
      expect(items.length).toBe(2);
    });
  });

  describe('保存', () => {
    beforeEach(() => {
      dialog = new TaskSetEditDialog({
        onSave,
        onClose,
      });
    });

    test('新規作成時にPOSTリクエストが送られる', async () => {
      mockedApi.post.mockResolvedValueOnce({ taskSet: { taskSetId: 1 } });
      
      dialog.show();
      
      // タスクセット名を入力
      const nameInput = document.querySelector('input[name="taskSetName"]') as HTMLInputElement;
      nameInput.value = '新規セット';
      nameInput.dispatchEvent(new Event('input'));
      
      // アイテムを追加
      const addButton = document.querySelector('button[data-testid="add-item-button"]') as HTMLButtonElement;
      addButton.click();
      
      // アイテム名を入力
      const itemNameInput = document.querySelector('input[data-testid="item-name-0"]') as HTMLInputElement;
      itemNameInput.value = 'タスク1';
      itemNameInput.dispatchEvent(new Event('input'));
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-button"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.post).toHaveBeenCalledWith('/task-sets', expect.objectContaining({
        taskSetName: '新規セット',
        items: expect.arrayContaining([
          expect.objectContaining({ taskName: 'タスク1' }),
        ]),
      }));
    });

    test('タスクセット名が空の場合は保存できない', async () => {
      dialog.show();
      
      // アイテムを追加
      const addButton = document.querySelector('button[data-testid="add-item-button"]') as HTMLButtonElement;
      addButton.click();
      
      // アイテム名を入力
      const itemNameInput = document.querySelector('input[data-testid="item-name-0"]') as HTMLInputElement;
      itemNameInput.value = 'タスク1';
      itemNameInput.dispatchEvent(new Event('input'));
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-button"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIは呼ばれない
      expect(mockedApi.post).not.toHaveBeenCalled();
    });

    test('アイテムがない場合は保存できない', async () => {
      dialog.show();
      
      // タスクセット名を入力
      const nameInput = document.querySelector('input[name="taskSetName"]') as HTMLInputElement;
      nameInput.value = '新規セット';
      nameInput.dispatchEvent(new Event('input'));
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-button"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIは呼ばれない
      expect(mockedApi.post).not.toHaveBeenCalled();
    });
  });

  describe('アイテム操作', () => {
    beforeEach(() => {
      dialog = new TaskSetEditDialog({
        onSave,
        onClose,
      });
    });

    test('アイテムを削除できる', () => {
      dialog.show();
      
      // 2つのアイテムを追加
      const addButton = document.querySelector('button[data-testid="add-item-button"]') as HTMLButtonElement;
      addButton.click();
      addButton.click();
      
      expect(document.querySelectorAll('.task-set-item').length).toBe(2);
      
      // 1つ目のアイテムを削除
      const deleteButton = document.querySelector('button[data-testid="delete-item-0"]') as HTMLButtonElement;
      deleteButton.click();
      
      expect(document.querySelectorAll('.task-set-item').length).toBe(1);
    });

    test('アイテムの順序を上に移動できる', () => {
      dialog.show();
      
      // 2つのアイテムを追加
      const addButton = document.querySelector('button[data-testid="add-item-button"]') as HTMLButtonElement;
      addButton.click();
      addButton.click();
      
      // アイテム名を入力
      const itemName0 = document.querySelector('input[data-testid="item-name-0"]') as HTMLInputElement;
      itemName0.value = '最初のタスク';
      const itemName1 = document.querySelector('input[data-testid="item-name-1"]') as HTMLInputElement;
      itemName1.value = '2番目のタスク';
      
      // 2番目のアイテムを上に移動
      const moveUpButton = document.querySelector('button[data-testid="move-up-1"]') as HTMLButtonElement;
      moveUpButton.click();
      
      // 順序が変わる
      const firstInput = document.querySelector('input[data-testid="item-name-0"]') as HTMLInputElement;
      expect(firstInput.value).toBe('2番目のタスク');
    });
  });

  describe('ダイアログ終了', () => {
    beforeEach(() => {
      dialog = new TaskSetEditDialog({
        onSave,
        onClose,
      });
    });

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
