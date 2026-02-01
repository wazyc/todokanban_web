/**
 * TaskEditDialogのテスト
 */

import { TaskEditDialog } from './TaskEditDialog';
import * as api from '../utils/api';
import { Task, Assignee } from '../types';

// モック設定
jest.mock('../utils/api');
const mockedApi = api as jest.Mocked<typeof api>;

describe('TaskEditDialog', () => {
  let dialog: TaskEditDialog;
  let onSave: jest.Mock;
  let onDelete: jest.Mock;
  let onClose: jest.Mock;

  const mockTask: Task = {
    taskId: 1,
    groupId: 10,
    taskName: 'テストタスク',
    description: 'タスクの説明',
    workDate: '2026-02-01',
    assignee: '担当者1',
    status: 'pending',
    completedDate: null,
    color: '#3b82f6',
  };

  const mockAssignees: Assignee[] = [
    { assigneeId: 1, assigneeName: '担当者1', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    { assigneeId: 2, assigneeName: '担当者2', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  ];

  beforeEach(() => {
    // DOMをクリア
    document.body.innerHTML = '';
    
    // コールバックをモック
    onSave = jest.fn();
    onDelete = jest.fn();
    onClose = jest.fn();
    
    // APIモック設定
    mockedApi.get.mockResolvedValue({ assignees: mockAssignees });
    
    // ダイアログを作成
    dialog = new TaskEditDialog({
      task: mockTask,
      onSave,
      onDelete,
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
      expect(document.querySelector('.dialog__title')?.textContent).toBe('タスク編集');
    });

    test('タスク情報が初期値として設定される', async () => {
      await dialog.show();
      
      // タスク名
      const nameInput = document.querySelector('input[name="taskName"]') as HTMLInputElement;
      expect(nameInput.value).toBe('テストタスク');
      
      // 説明
      const descInput = document.querySelector('textarea[name="description"]') as HTMLTextAreaElement;
      expect(descInput.value).toBe('タスクの説明');
      
      // 作業日
      const dateInput = document.querySelector('input[name="workDate"]') as HTMLInputElement;
      expect(dateInput.value).toBe('2026-02-01');
    });

    test('状態ボタンが表示される', async () => {
      await dialog.show();
      
      // 状態切り替えボタン
      const statusButton = document.querySelector('button[data-testid="status-toggle"]') as HTMLButtonElement;
      expect(statusButton).not.toBeNull();
      expect(statusButton.textContent).toContain('未実施');
    });
  });

  describe('状態切り替え', () => {
    test('未実施から完了に切り替えられる', async () => {
      await dialog.show();
      
      const statusButton = document.querySelector('button[data-testid="status-toggle"]') as HTMLButtonElement;
      
      // クリックして状態を切り替え
      statusButton.click();
      
      // 表示が変わる
      expect(statusButton.textContent).toContain('完了');
    });

    test('完了から未実施に切り替えられる', async () => {
      // 完了タスクを設定
      dialog = new TaskEditDialog({
        task: { ...mockTask, status: 'completed', completedDate: '2026-02-01' },
        onSave,
        onDelete,
        onClose,
      });
      
      await dialog.show();
      
      const statusButton = document.querySelector('button[data-testid="status-toggle"]') as HTMLButtonElement;
      expect(statusButton.textContent).toContain('完了');
      
      // クリックして状態を切り替え
      statusButton.click();
      
      // 表示が変わる
      expect(statusButton.textContent).toContain('未実施');
    });
  });

  describe('保存', () => {
    test('保存ボタンをクリックするとAPIが呼ばれる', async () => {
      mockedApi.put.mockResolvedValueOnce({});
      
      await dialog.show();
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-button"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.put).toHaveBeenCalledWith('/tasks/1', expect.objectContaining({
        taskName: 'テストタスク',
        description: 'タスクの説明',
        workDate: '2026-02-01',
      }));
      
      // コールバックが呼ばれた
      expect(onSave).toHaveBeenCalled();
    });

    test('タスク名が空の場合は保存できない', async () => {
      await dialog.show();
      
      // タスク名をクリア
      const nameInput = document.querySelector('input[name="taskName"]') as HTMLInputElement;
      nameInput.value = '';
      nameInput.dispatchEvent(new Event('input'));
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-button"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIは呼ばれない
      expect(mockedApi.put).not.toHaveBeenCalled();
    });
  });

  describe('削除', () => {
    test('削除ボタンをクリックすると確認ダイアログが表示される', async () => {
      await dialog.show();
      
      // 削除ボタンをクリック
      const deleteButton = document.querySelector('button[data-testid="delete-button"]') as HTMLButtonElement;
      deleteButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // 確認ダイアログが表示される
      const dialogs = document.querySelectorAll('.dialog');
      expect(dialogs.length).toBeGreaterThan(1);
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
