/**
 * TaskGroupCreateDialogのテスト
 */

import { TaskGroupCreateDialog } from './TaskGroupCreateDialog';
import * as api from '../utils/api';
import { Assignee, TaskSet, TaskSetItem } from '../types';

// モック設定
jest.mock('../utils/api');
const mockedApi = api as jest.Mocked<typeof api>;

describe('TaskGroupCreateDialog', () => {
  let dialog: TaskGroupCreateDialog;
  let onSave: jest.Mock;
  let onClose: jest.Mock;

  const mockAssignees: Assignee[] = [
    { assigneeId: 1, assigneeName: '担当者1', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    { assigneeId: 2, assigneeName: '担当者2', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  ];

  const mockTaskSets: TaskSet[] = [
    { taskSetId: 1, taskSetName: 'セット1', description: '', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  ];

  const mockTaskSetItems: TaskSetItem[] = [
    { itemId: 1, taskSetId: 1, itemOrder: 1, taskName: 'タスク1', description: '', daysOffset: 0, color: '#3b82f6' },
    { itemId: 2, taskSetId: 1, itemOrder: 2, taskName: 'タスク2', description: '', daysOffset: 3, color: '#10b981' },
  ];

  beforeEach(() => {
    // DOMをクリア
    document.body.innerHTML = '';
    
    // コールバックをモック
    onSave = jest.fn();
    onClose = jest.fn();
    
    // APIモック設定
    mockedApi.get.mockImplementation((url: string) => {
      if (url === '/assignees') {
        return Promise.resolve({ assignees: mockAssignees });
      }
      if (url === '/task-sets') {
        return Promise.resolve({ taskSets: mockTaskSets });
      }
      if (url.startsWith('/task-sets/')) {
        return Promise.resolve({ taskSet: mockTaskSets[0], items: mockTaskSetItems });
      }
      return Promise.resolve({});
    });
    
    // ダイアログを作成
    dialog = new TaskGroupCreateDialog({
      onSave,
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
      expect(document.querySelector('.dialog__title')?.textContent).toBe('タスク登録');
    });

    test('グループ名入力欄が表示される', async () => {
      await dialog.show();
      
      const groupNameInput = document.querySelector('input[name="groupName"]') as HTMLInputElement;
      expect(groupNameInput).not.toBeNull();
    });

    test('タスク追加ボタンが表示される', async () => {
      await dialog.show();
      
      const addButton = document.querySelector('button[data-testid="add-task-button"]');
      expect(addButton).not.toBeNull();
    });

    test('タスクセットから追加セクションが表示される', async () => {
      await dialog.show();
      
      // タスクセット選択
      const taskSetSelect = document.querySelector('select[data-testid="task-set-select"]');
      expect(taskSetSelect).not.toBeNull();
      
      // 基準日
      const baseDateInput = document.querySelector('input[data-testid="base-date-input"]');
      expect(baseDateInput).not.toBeNull();
    });
  });

  describe('タスク追加', () => {
    test('タスク追加ボタンでタスクが追加される', async () => {
      await dialog.show();
      
      const addButton = document.querySelector('button[data-testid="add-task-button"]') as HTMLButtonElement;
      addButton.click();
      
      // タスク行が追加される
      const taskRows = document.querySelectorAll('.task-row');
      expect(taskRows.length).toBe(1);
    });

    test('タスクを削除できる', async () => {
      await dialog.show();
      
      // タスクを追加
      const addButton = document.querySelector('button[data-testid="add-task-button"]') as HTMLButtonElement;
      addButton.click();
      addButton.click();
      
      expect(document.querySelectorAll('.task-row').length).toBe(2);
      
      // 1つ目のタスクを削除
      const deleteButton = document.querySelector('button[data-testid="delete-task-0"]') as HTMLButtonElement;
      deleteButton.click();
      
      expect(document.querySelectorAll('.task-row').length).toBe(1);
    });
  });

  describe('タスクセットから追加', () => {
    test('タスクセットを選択してまとめて追加ボタンをクリックするとタスクが追加される', async () => {
      await dialog.show();
      
      // タスクセットを選択
      const taskSetSelect = document.querySelector('select[data-testid="task-set-select"]') as HTMLSelectElement;
      taskSetSelect.value = '1';
      taskSetSelect.dispatchEvent(new Event('change'));
      
      // 基準日を入力
      const baseDateInput = document.querySelector('input[data-testid="base-date-input"]') as HTMLInputElement;
      baseDateInput.value = '2026-02-01';
      baseDateInput.dispatchEvent(new Event('change'));
      
      // まとめて追加ボタンをクリック
      const applyButton = document.querySelector('button[data-testid="apply-task-set-button"]') as HTMLButtonElement;
      applyButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // タスクが追加される
      const taskRows = document.querySelectorAll('.task-row');
      expect(taskRows.length).toBe(2);  // mockTaskSetItemsに2つある
    });
  });

  describe('保存', () => {
    test('保存ボタンをクリックするとAPIが呼ばれる', async () => {
      mockedApi.post.mockResolvedValueOnce({ groupId: 1, taskIds: [1] });
      
      await dialog.show();
      
      // タスクを追加
      const addButton = document.querySelector('button[data-testid="add-task-button"]') as HTMLButtonElement;
      addButton.click();
      
      // タスク名を入力
      const taskNameInput = document.querySelector('input[data-testid="task-name-0"]') as HTMLInputElement;
      taskNameInput.value = 'テストタスク';
      taskNameInput.dispatchEvent(new Event('input'));
      
      // 作業日を入力
      const workDateInput = document.querySelector('input[data-testid="work-date-0"]') as HTMLInputElement;
      workDateInput.value = '2026-02-01';
      workDateInput.dispatchEvent(new Event('change'));
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-button"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.post).toHaveBeenCalledWith('/tasks/batch', expect.objectContaining({
        tasks: expect.arrayContaining([
          expect.objectContaining({ taskName: 'テストタスク' }),
        ]),
      }));
    });

    test('タスクがない場合は保存できない', async () => {
      await dialog.show();
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-button"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIは呼ばれない
      expect(mockedApi.post).not.toHaveBeenCalled();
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
