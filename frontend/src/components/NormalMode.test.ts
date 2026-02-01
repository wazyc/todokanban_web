/**
 * TODO Kanban Web 通常モードコンポーネント テスト
 *
 * NormalModeコンポーネントのテスト
 */

import { NormalMode } from './NormalMode';
import { Task, TaskGroup, FilterSettings } from '../types';

describe('NormalMode', () => {
  // テスト用タスク
  const mockTasks: Task[] = [
    {
      taskId: 1,
      groupId: 1,
      taskName: 'タスクA',
      description: '説明A',
      workDate: '2026-02-01',
      assignee: '担当者1',
      status: 'pending',
      completedDate: null,
      color: '#3b82f6',
    },
    {
      taskId: 2,
      groupId: 1,
      taskName: 'タスクB',
      description: '',
      workDate: '2026-02-02',
      assignee: '',
      status: 'completed',
      completedDate: '2026-02-01',
      color: '#10b981',
    },
    {
      taskId: 3,
      groupId: 2,
      taskName: 'タスクC',
      description: '説明C',
      workDate: '2026-02-01',
      assignee: '担当者2',
      status: 'pending',
      completedDate: null,
      color: '#f59e0b',
    },
  ];

  // テスト用タスクグループ
  const mockGroups: TaskGroup[] = [
    {
      groupId: 1,
      groupName: 'グループ1',
      userId: 1,
      totalTasks: 2,
      pendingTasks: 1,
      completedTasks: 1,
      createdAt: '2026-01-31T10:00:00',
      updatedAt: '2026-01-31T10:00:00',
    },
    {
      groupId: 2,
      groupName: 'グループ2',
      userId: 1,
      totalTasks: 1,
      pendingTasks: 1,
      completedTasks: 0,
      createdAt: '2026-01-31T11:00:00',
      updatedAt: '2026-01-31T11:00:00',
    },
  ];

  let normalMode: NormalMode;
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    document.body.removeChild(container);
  });

  describe('コンストラクタ', () => {
    it('インスタンスを作成できること', () => {
      normalMode = new NormalMode({
        onTaskClick: jest.fn(),
        onGroupClick: jest.fn(),
      });
      expect(normalMode).toBeDefined();
    });
  });

  describe('render', () => {
    beforeEach(() => {
      normalMode = new NormalMode({
        onTaskClick: jest.fn(),
        onGroupClick: jest.fn(),
      });
    });

    it('要素を返すこと', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'date',
      });
      expect(element).toBeInstanceOf(HTMLElement);
    });

    it('作業日順で表示した場合、単一テーブルが生成されること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'date',
      });
      const tables = element.querySelectorAll('.normal-mode__table');
      expect(tables.length).toBe(1);
    });

    it('タスクグループ順で表示した場合、グループ数分のテーブルが生成されること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'group',
      });
      const sections = element.querySelectorAll('.normal-mode__group');
      expect(sections.length).toBe(2);
    });

    it('完了済みを非表示にした場合、未完了タスクのみ表示されること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: false,
        sortOrder: 'date',
      });
      const rows = element.querySelectorAll('.normal-mode__task-row');
      expect(rows.length).toBe(2); // pending のみ
    });

    it('タスクが0件の場合、空メッセージが表示されること', () => {
      const element = normalMode.render([], mockGroups, {
        showCompleted: true,
        sortOrder: 'date',
      });
      const emptyMessage = element.querySelector('.normal-mode__empty');
      expect(emptyMessage).not.toBeNull();
    });
  });

  describe('イベントハンドラ', () => {
    let onTaskClick: jest.Mock;
    let onGroupClick: jest.Mock;

    beforeEach(() => {
      onTaskClick = jest.fn();
      onGroupClick = jest.fn();
      normalMode = new NormalMode({
        onTaskClick,
        onGroupClick,
      });
    });

    it('タスク名クリックでonTaskClickが呼ばれること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'date',
      });
      container.appendChild(element);

      const taskNameLink = element.querySelector('.normal-mode__task-name');
      expect(taskNameLink).not.toBeNull();
      
      taskNameLink?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(onTaskClick).toHaveBeenCalledWith(expect.objectContaining({
        taskId: expect.any(Number),
      }));
    });

    it('グループ名クリックでonGroupClickが呼ばれること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'group',
      });
      container.appendChild(element);

      const groupNameLink = element.querySelector('.normal-mode__group-name');
      expect(groupNameLink).not.toBeNull();
      
      groupNameLink?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(onGroupClick).toHaveBeenCalledWith(expect.objectContaining({
        groupId: expect.any(Number),
      }));
    });
  });

  describe('ソート機能', () => {
    beforeEach(() => {
      normalMode = new NormalMode({
        onTaskClick: jest.fn(),
        onGroupClick: jest.fn(),
      });
    });

    it('作業日順で正しくソートされること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'date',
      });
      const rows = element.querySelectorAll('.normal-mode__task-row');
      
      // 日付順（昇順）になっているか確認
      const firstWorkDate = rows[0]?.querySelector('.normal-mode__work-date')?.textContent;
      expect(firstWorkDate).toContain('02/01');
    });
  });

  describe('スタイル', () => {
    beforeEach(() => {
      normalMode = new NormalMode({
        onTaskClick: jest.fn(),
        onGroupClick: jest.fn(),
      });
    });

    it('タスク名がタスク色で表示されること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'date',
      });
      const taskNameLink = element.querySelector('.normal-mode__task-name') as HTMLElement;
      expect(taskNameLink).not.toBeNull();
      expect(taskNameLink.style.color).toBe('rgb(59, 130, 246)'); // #3b82f6
    });

    it('完了タスクに完了スタイルが適用されること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'date',
      });
      const completedRows = element.querySelectorAll('.normal-mode__task-row--completed');
      expect(completedRows.length).toBe(1);
    });
  });

  describe('グループ表示', () => {
    beforeEach(() => {
      normalMode = new NormalMode({
        onTaskClick: jest.fn(),
        onGroupClick: jest.fn(),
      });
    });

    it('グループ順表示でグループヘッダーが表示されること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'group',
      });
      const groupHeaders = element.querySelectorAll('.normal-mode__group-header');
      expect(groupHeaders.length).toBe(2);
    });

    it('グループ名が表示されること', () => {
      const element = normalMode.render(mockTasks, mockGroups, {
        showCompleted: true,
        sortOrder: 'group',
      });
      const groupName = element.querySelector('.normal-mode__group-name');
      expect(groupName?.textContent).toContain('グループ1');
    });
  });
});
