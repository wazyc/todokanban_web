/**
 * TaskGroupEditDialogのテスト
 */

import { TaskGroupEditDialog } from './TaskGroupEditDialog';
import * as api from '../utils/api';
import { Task, TaskGroup, Assignee, TaskSet, TaskSetItem } from '../types';

// モック設定
jest.mock('../utils/api');
const mockedApi = api as jest.Mocked<typeof api>;

describe('TaskGroupEditDialog', () => {
  let dialog: TaskGroupEditDialog;
  let onSave: jest.Mock;
  let onClose: jest.Mock;

  const mockGroup: TaskGroup = {
    groupId: 10,
    groupName: 'テストグループ',
    userId: 1,
    totalTasks: 2,
    pendingTasks: 1,
    completedTasks: 1,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };

  const mockTasks: Task[] = [
    { taskId: 1, groupId: 10, taskName: 'タスク1', description: '', workDate: '2026-02-01', assignee: '担当者1', status: 'pending', completedDate: null, color: '#3b82f6' },
    { taskId: 2, groupId: 10, taskName: 'タスク2', description: '', workDate: '2026-02-02', assignee: '', status: 'completed', completedDate: '2026-02-02', color: '#10b981' },
  ];

  const mockAssignees: Assignee[] = [
    { assigneeId: 1, assigneeName: '担当者1', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
    { assigneeId: 2, assigneeName: '担当者2', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  ];

  const mockTaskSets: TaskSet[] = [
    { taskSetId: 1, taskSetName: 'セット1', description: '', userId: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  ];

  const mockTaskSetItems: TaskSetItem[] = [
    { itemId: 1, taskSetId: 1, itemOrder: 1, taskName: '追加タスク', description: '', daysOffset: 0, color: '#3b82f6' },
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
    dialog = new TaskGroupEditDialog({
      group: mockGroup,
      tasks: mockTasks,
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
      expect(document.querySelector('.dialog__title')?.textContent).toBe('タスクグループ編集');
    });

    test('グループ名が初期値として設定される', async () => {
      await dialog.show();
      
      const groupNameInput = document.querySelector('input[name="groupName"]') as HTMLInputElement;
      expect(groupNameInput.value).toBe('テストグループ');
    });

    test('既存タスクが表示される', async () => {
      await dialog.show();
      
      // タスク行が2つある
      const taskRows = document.querySelectorAll('.task-row');
      expect(taskRows.length).toBe(2);
    });
  });

  describe('グループ名更新', () => {
    test('グループ名を変更してフォーカスを外すとAPIが呼ばれる', async () => {
      mockedApi.put.mockResolvedValueOnce({});
      
      await dialog.show();
      
      const groupNameInput = document.querySelector('input[name="groupName"]') as HTMLInputElement;
      
      // 名前を変更
      groupNameInput.value = '変更後のグループ名';
      groupNameInput.dispatchEvent(new Event('blur'));
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.put).toHaveBeenCalledWith('/task-groups/10', { groupName: '変更後のグループ名' });
    });
  });

  describe('タスク操作', () => {
    test('新規タスクを追加できる', async () => {
      await dialog.show();
      
      const addButton = document.querySelector('button[data-testid="add-task-button"]') as HTMLButtonElement;
      addButton.click();
      
      // タスク行が増える
      const taskRows = document.querySelectorAll('.task-row');
      expect(taskRows.length).toBe(3);  // 既存2 + 新規1
    });

    test('新規タスクを保存できる', async () => {
      mockedApi.post.mockResolvedValueOnce({ task: { taskId: 3 } });
      
      await dialog.show();
      
      // 新規タスクを追加
      const addButton = document.querySelector('button[data-testid="add-task-button"]') as HTMLButtonElement;
      addButton.click();
      
      // タスク名を入力
      const taskNameInput = document.querySelector('input[data-testid="task-name-new-0"]') as HTMLInputElement;
      taskNameInput.value = '新規タスク';
      taskNameInput.dispatchEvent(new Event('input'));
      
      // 作業日を入力
      const workDateInput = document.querySelector('input[data-testid="work-date-new-0"]') as HTMLInputElement;
      workDateInput.value = '2026-02-10';
      workDateInput.dispatchEvent(new Event('change'));
      
      // 保存ボタンをクリック
      const saveButton = document.querySelector('button[data-testid="save-new-0"]') as HTMLButtonElement;
      saveButton.click();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // APIが呼ばれた
      expect(mockedApi.post).toHaveBeenCalledWith('/tasks', expect.objectContaining({
        groupId: 10,
        taskName: '新規タスク',
        workDate: '2026-02-10',
      }));
    });

    test('既存タスクを編集できる', async () => {
      await dialog.show();
      
      // 編集ボタンをクリック
      const editButton = document.querySelector('button[data-testid="edit-task-1"]') as HTMLButtonElement;
      editButton.click();
      
      // 入力フィールドが表示される
      const taskNameInput = document.querySelector('input[data-testid="task-name-1"]') as HTMLInputElement;
      expect(taskNameInput).not.toBeNull();
    });
  });

  describe('グループ削除', () => {
    test('未完了タスクがない場合は削除ボタンが表示される', async () => {
      // 全タスク完了状態のグループを作成
      const allCompletedGroup = { ...mockGroup, pendingTasks: 0, completedTasks: 2 };
      const allCompletedTasks = mockTasks.map(t => ({ ...t, status: 'completed' as const }));
      
      dialog = new TaskGroupEditDialog({
        group: allCompletedGroup,
        tasks: allCompletedTasks,
        onSave,
        onClose,
      });
      
      await dialog.show();
      
      // 削除ボタンが表示される
      const deleteButton = document.querySelector('button[data-testid="delete-group-button"]');
      expect(deleteButton).not.toBeNull();
    });

    test('未完了タスクがある場合は削除ボタンが非表示', async () => {
      await dialog.show();
      
      // 削除ボタンが非表示
      const deleteButton = document.querySelector('button[data-testid="delete-group-button"]');
      expect(deleteButton).toBeNull();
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
