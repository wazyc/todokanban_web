/**
 * TODO Kanban Web かんばんモードコンポーネント テスト
 *
 * KanbanModeコンポーネントのテスト
 */

import { KanbanMode } from './KanbanMode';
import { Task, TaskGroup } from '../types';

describe('KanbanMode', () => {
  // テスト用の基準日（2026-02-01を日曜とする）
  const baseDate = new Date('2026-02-01');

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
      workDate: '2026-01-30',
      assignee: '担当者2',
      status: 'pending',
      completedDate: null,
      color: '#f59e0b',
    },
    {
      taskId: 4,
      groupId: 2,
      taskName: 'タスクD',
      description: '',
      workDate: '2026-02-10',
      assignee: '',
      status: 'pending',
      completedDate: null,
      color: '#ef4444',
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
      totalTasks: 2,
      pendingTasks: 2,
      completedTasks: 0,
      createdAt: '2026-01-31T11:00:00',
      updatedAt: '2026-01-31T11:00:00',
    },
  ];

  let kanbanMode: KanbanMode;
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    // 日付をモック
    jest.useFakeTimers();
    jest.setSystemTime(baseDate);
  });

  afterEach(() => {
    document.body.removeChild(container);
    jest.useRealTimers();
  });

  describe('コンストラクタ', () => {
    it('インスタンスを作成できること', () => {
      kanbanMode = new KanbanMode({
        onTaskClick: jest.fn(),
      });
      expect(kanbanMode).toBeDefined();
    });
  });

  describe('render', () => {
    beforeEach(() => {
      kanbanMode = new KanbanMode({
        onTaskClick: jest.fn(),
      });
    });

    it('要素を返すこと', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      expect(element).toBeInstanceOf(HTMLElement);
    });

    it('過去列 + 2週間分の列が生成されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      const columns = element.querySelectorAll('.kanban-mode__column');
      // 過去列 + 今日から14日分 = 15列
      expect(columns.length).toBe(15);
    });

    it('未完了タスクのみがカードとして表示されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      const cards = element.querySelectorAll('.kanban-mode__card');
      // completed以外のタスク = 3件
      expect(cards.length).toBe(3);
    });

    it('過去のタスクは過去列に表示されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      const pastColumn = element.querySelector('.kanban-mode__column--past');
      expect(pastColumn).not.toBeNull();
      
      const pastCards = pastColumn?.querySelectorAll('.kanban-mode__card');
      expect(pastCards?.length).toBe(1); // 2026-01-30 のタスク
    });

    it('タスクが0件の場合でも列が表示されること', () => {
      const element = kanbanMode.render([], mockGroups);
      const columns = element.querySelectorAll('.kanban-mode__column');
      expect(columns.length).toBe(15);
    });
  });

  describe('イベントハンドラ', () => {
    let onTaskClick: jest.Mock;

    beforeEach(() => {
      onTaskClick = jest.fn();
      kanbanMode = new KanbanMode({
        onTaskClick,
      });
    });

    it('カードクリックでonTaskClickが呼ばれること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const card = element.querySelector('.kanban-mode__card');
      expect(card).not.toBeNull();
      
      card?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(onTaskClick).toHaveBeenCalledWith(expect.objectContaining({
        taskId: expect.any(Number),
      }));
    });
  });

  describe('ドラッグ＆ドロップ', () => {
    let onTaskClick: jest.Mock;
    let onTaskDateChange: jest.Mock;

    /**
     * jsdomではDragEventがサポートされていないため、
     * dataTransferをモックしたカスタムイベントを作成する
     */
    function createDragEvent(type: string, data?: string): Event {
      const event = new Event(type, { bubbles: true, cancelable: true });
      if (data !== undefined) {
        Object.defineProperty(event, 'dataTransfer', {
          value: {
            data: data,
            setData: jest.fn(),
            getData: () => data,
          },
        });
      } else {
        Object.defineProperty(event, 'dataTransfer', {
          value: {
            data: '',
            setData: jest.fn((_: string, v: string) => {
              (event as Event & { dataTransfer: { data: string } }).dataTransfer.data = v;
            }),
            getData: () => (event as Event & { dataTransfer: { data: string } }).dataTransfer.data,
          },
        });
      }
      return event;
    }

    beforeEach(() => {
      onTaskClick = jest.fn();
      onTaskDateChange = jest.fn();
      kanbanMode = new KanbanMode({
        onTaskClick,
        onTaskDateChange,
      });
    });

    it('カードがdraggable属性を持つこと', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const card = element.querySelector('.kanban-mode__card') as HTMLElement;
      expect(card).not.toBeNull();
      expect(card.draggable).toBe(true);
    });

    it('dragstart時にカードにドラッグ中クラスが追加されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const card = element.querySelector('.kanban-mode__card') as HTMLElement;
      expect(card).not.toBeNull();

      const dragEvent = createDragEvent('dragstart');
      card.dispatchEvent(dragEvent);

      expect(card.classList.contains('kanban-mode__card--dragging')).toBe(true);
    });

    it('dragend時にドラッグ中クラスが削除されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const card = element.querySelector('.kanban-mode__card') as HTMLElement;
      card.classList.add('kanban-mode__card--dragging');

      const dragEndEvent = createDragEvent('dragend');
      card.dispatchEvent(dragEndEvent);

      expect(card.classList.contains('kanban-mode__card--dragging')).toBe(false);
    });

    it('日付列がdateKey属性を持つこと', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      // 今日の列を取得（過去列でない最初の列）
      const dateColumn = element.querySelector('.kanban-mode__column--today') as HTMLElement;
      expect(dateColumn).not.toBeNull();
      expect(dateColumn.dataset.dateKey).toBe('2026-02-01');
    });

    it('日付列にドロップするとonTaskDateChangeが呼ばれること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const dateColumn = element.querySelector('.kanban-mode__column--today') as HTMLElement;
      expect(dateColumn).not.toBeNull();

      const dropEvent = createDragEvent('drop', '1');
      dateColumn.dispatchEvent(dropEvent);

      // 列の空白部分へのドロップなので、末尾の位置（1）で呼ばれる
      expect(onTaskDateChange).toHaveBeenCalledWith(1, '2026-02-01', 1);
    });

    it('過去列はドロップ対象外であること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const pastColumn = element.querySelector('.kanban-mode__column--past') as HTMLElement;
      expect(pastColumn).not.toBeNull();
      // 過去列にはdateKey属性がないこと
      expect(pastColumn.dataset.dateKey).toBeUndefined();
    });

    it('dragover時にドラッグオーバークラスが追加されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const dateColumn = element.querySelector('.kanban-mode__column--today') as HTMLElement;
      expect(dateColumn).not.toBeNull();

      const dragOverEvent = createDragEvent('dragover');
      dateColumn.dispatchEvent(dragOverEvent);

      expect(dateColumn.classList.contains('kanban-mode__column--drag-over')).toBe(true);
    });

    it('dragleave時にドラッグオーバークラスが削除されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const dateColumn = element.querySelector('.kanban-mode__column--today') as HTMLElement;
      dateColumn.classList.add('kanban-mode__column--drag-over');

      const dragLeaveEvent = createDragEvent('dragleave');
      dateColumn.dispatchEvent(dragLeaveEvent);

      expect(dateColumn.classList.contains('kanban-mode__column--drag-over')).toBe(false);
    });

    it('onTaskDateChangeが未設定でもドロップでエラーにならないこと', () => {
      kanbanMode = new KanbanMode({
        onTaskClick,
        // onTaskDateChangeを設定しない
      });
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const dateColumn = element.querySelector('.kanban-mode__column--today') as HTMLElement;
      const dropEvent = createDragEvent('drop', '1');

      // エラーが発生しないこと
      expect(() => {
        dateColumn.dispatchEvent(dropEvent);
      }).not.toThrow();
    });
  });

  describe('カード表示', () => {
    beforeEach(() => {
      kanbanMode = new KanbanMode({
        onTaskClick: jest.fn(),
      });
    });

    it('カードにタスク名が表示されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      // 今日の列からカードを取得（過去列でないカード）
      const todayColumn = element.querySelector('.kanban-mode__column--today');
      const cardName = todayColumn?.querySelector('.kanban-mode__card-name');
      expect(cardName?.textContent).toBe('タスクA');
    });

    it('カードに担当者が表示されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      // 今日の列からカードを取得
      const todayColumn = element.querySelector('.kanban-mode__column--today');
      const cardAssignee = todayColumn?.querySelector('.kanban-mode__card-assignee');
      expect(cardAssignee?.textContent).toBe('担当者1');
    });

    it('カードにタスク色のボーダーが適用されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      // 今日の列からカードを取得
      const todayColumn = element.querySelector('.kanban-mode__column--today');
      const card = todayColumn?.querySelector('.kanban-mode__card') as HTMLElement;
      expect(card).not.toBeNull();
      // 色コードが設定されていることを確認（rgb形式またはhex形式）
      expect(card.style.borderLeftColor).toMatch(/(rgb\(59, 130, 246\)|#3b82f6)/);
    });

    it('担当者が空の場合は担当者欄が表示されないこと', () => {
      // タスク4は担当者が空
      const element = kanbanMode.render(
        mockTasks.filter(t => t.taskId === 4),
        mockGroups
      );
      const cards = element.querySelectorAll('.kanban-mode__card');
      expect(cards.length).toBe(1);
      
      const assignee = cards[0]?.querySelector('.kanban-mode__card-assignee');
      // 担当者が空の場合、要素は存在するが空文字
      expect(assignee?.textContent?.trim()).toBe('');
    });
  });

  describe('日付列', () => {
    beforeEach(() => {
      kanbanMode = new KanbanMode({
        onTaskClick: jest.fn(),
      });
    });

    it('過去列のヘッダーに「過去」と表示されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      const pastHeader = element.querySelector('.kanban-mode__column--past .kanban-mode__column-header');
      expect(pastHeader?.textContent).toContain('過去');
    });

    it('今日の列にマーカーが付くこと', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      const todayColumn = element.querySelector('.kanban-mode__column--today');
      expect(todayColumn).not.toBeNull();
    });

    it('土日の列にマーカーが付くこと', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      const weekendColumns = element.querySelectorAll('.kanban-mode__column--weekend');
      // 2週間で土日は4回ある（2/1日, 2/7土, 2/8日, 2/14土）
      expect(weekendColumns.length).toBeGreaterThanOrEqual(2);
    });

    it('日付ヘッダーに月日と曜日が表示されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      const headers = element.querySelectorAll('.kanban-mode__column-header');
      // 最初の日付列（過去列の次）
      const dateHeader = headers[1];
      // 2/1（日）の形式
      expect(dateHeader?.textContent).toMatch(/\d+\/\d+/);
    });
  });

  describe('スクロール', () => {
    beforeEach(() => {
      kanbanMode = new KanbanMode({
        onTaskClick: jest.fn(),
      });
    });

    it('横スクロール可能なコンテナが生成されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      expect(element.classList.contains('kanban-mode')).toBe(true);
    });
  });

  describe('日付移動時の挿入位置指定', () => {
    let onTaskClick: jest.Mock;
    let onTaskDateChange: jest.Mock;
    let onTaskReorder: jest.Mock;

    /**
     * 複数のデータを保持できるdataTransferをモックしたカスタムイベントを作成
     */
    function createAdvancedDragEvent(type: string, dataMap?: Map<string, string>): Event {
      const event = new Event(type, { bubbles: true, cancelable: true });
      const storage = dataMap || new Map<string, string>();
      
      Object.defineProperty(event, 'dataTransfer', {
        value: {
          setData: jest.fn((key: string, value: string) => {
            storage.set(key, value);
          }),
          getData: jest.fn((key: string) => {
            return storage.get(key) || '';
          }),
        },
      });
      
      return event;
    }

    beforeEach(() => {
      onTaskClick = jest.fn();
      onTaskDateChange = jest.fn();
      onTaskReorder = jest.fn();
      kanbanMode = new KanbanMode({
        onTaskClick,
        onTaskDateChange,
        onTaskReorder,
      });
    });

    it('ドラッグ開始時にtaskIdとworkDateが保存されること', () => {
      const element = kanbanMode.render(mockTasks, mockGroups);
      container.appendChild(element);

      const card = element.querySelector('.kanban-mode__card') as HTMLElement;
      expect(card).not.toBeNull();

      const dragEvent = createAdvancedDragEvent('dragstart');
      card.dispatchEvent(dragEvent);

      const dataTransfer = (dragEvent as any).dataTransfer;
      expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', expect.any(String));
      expect(dataTransfer.setData).toHaveBeenCalledWith('application/x-task-workdate', expect.any(String));
    });

    it('異なる日付列へのドロップ時にonTaskDateChangeが挿入位置付きで呼ばれること', () => {
      // 2つのタスクを同じ日付に配置
      const testTasks: Task[] = [
        { ...mockTasks[0], taskId: 10, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 11, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 12, workDate: '2026-02-04' }, // これを移動する
      ];

      const element = kanbanMode.render(testTasks, mockGroups);
      container.appendChild(element);

      // 2/4のカードを取得
      const cards = Array.from(element.querySelectorAll('.kanban-mode__card'));
      const draggedCard = cards.find(c => (c as HTMLElement).dataset.taskId === '12') as HTMLElement;
      expect(draggedCard).not.toBeNull();

      // 2/3の列を取得
      const columns = Array.from(element.querySelectorAll('.kanban-mode__column'));
      const targetColumn = columns.find(c => (c as HTMLElement).dataset.dateKey === '2026-02-03') as HTMLElement;
      expect(targetColumn).not.toBeNull();

      const cardContainer = targetColumn.querySelector('.kanban-mode__cards') as HTMLElement;
      expect(cardContainer).not.toBeNull();

      // ドラッグ開始
      const dataMap = new Map<string, string>();
      const dragStartEvent = createAdvancedDragEvent('dragstart', dataMap);
      draggedCard.dispatchEvent(dragStartEvent);

      // データを設定（実際のイベントハンドラでの動作をシミュレート）
      dataMap.set('text/plain', '12');
      dataMap.set('application/x-task-workdate', '2026-02-04');

      // ドラッグされたカードをカードコンテナに追加（先頭に）
      draggedCard.classList.add('kanban-mode__card--dragging');
      const firstCard = cardContainer.firstChild;
      if (firstCard) {
        cardContainer.insertBefore(draggedCard, firstCard);
      }

      // ドロップイベント
      const dropEvent = createAdvancedDragEvent('drop', dataMap);
      cardContainer.dispatchEvent(dropEvent);

      // onTaskDateChangeが挿入位置0で呼ばれることを確認
      expect(onTaskDateChange).toHaveBeenCalledWith(12, '2026-02-03', 0);
      // onTaskReorderは呼ばれないことを確認
      expect(onTaskReorder).not.toHaveBeenCalled();
    });

    it('同じ日付列内でのドロップ時にonTaskReorderのみが呼ばれること', () => {
      // 同じ日付に複数のタスクを配置
      const testTasks: Task[] = [
        { ...mockTasks[0], taskId: 20, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 21, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 22, workDate: '2026-02-03' },
      ];

      const element = kanbanMode.render(testTasks, mockGroups);
      container.appendChild(element);

      // 2/3の列を取得
      const columns = Array.from(element.querySelectorAll('.kanban-mode__column'));
      const column = columns.find(c => (c as HTMLElement).dataset.dateKey === '2026-02-03') as HTMLElement;
      expect(column).not.toBeNull();

      const cardContainer = column.querySelector('.kanban-mode__cards') as HTMLElement;
      expect(cardContainer).not.toBeNull();

      // データを設定
      const dataMap = new Map<string, string>();
      dataMap.set('text/plain', '20');
      dataMap.set('application/x-task-workdate', '2026-02-03');

      // ドロップイベント
      const dropEvent = createAdvancedDragEvent('drop', dataMap);
      cardContainer.dispatchEvent(dropEvent);

      // onTaskReorderのみが呼ばれることを確認
      expect(onTaskReorder).toHaveBeenCalledWith('2026-02-03', expect.any(Array));
      // onTaskDateChangeは呼ばれないことを確認
      expect(onTaskDateChange).not.toHaveBeenCalled();
    });

    it('列の空白部分へのドロップ時に末尾の位置でonTaskDateChangeが呼ばれること', () => {
      const testTasks: Task[] = [
        { ...mockTasks[0], taskId: 30, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 31, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 32, workDate: '2026-02-04' }, // これを移動
      ];

      const element = kanbanMode.render(testTasks, mockGroups);
      container.appendChild(element);

      // 2/3の列を取得
      const columns = Array.from(element.querySelectorAll('.kanban-mode__column'));
      const targetColumn = columns.find(c => (c as HTMLElement).dataset.dateKey === '2026-02-03') as HTMLElement;
      expect(targetColumn).not.toBeNull();

      const cardContainer = targetColumn.querySelector('.kanban-mode__cards') as HTMLElement;
      const currentCardCount = cardContainer.querySelectorAll('.kanban-mode__card').length;

      // データを設定
      const dataMap = new Map<string, string>();
      dataMap.set('text/plain', '32');
      dataMap.set('application/x-task-workdate', '2026-02-04');

      // 列の空白部分（列自体）にドロップ
      const dropEvent = createAdvancedDragEvent('drop', dataMap);
      targetColumn.dispatchEvent(dropEvent);

      // 末尾の位置（既存のカード数）でonTaskDateChangeが呼ばれることを確認
      expect(onTaskDateChange).toHaveBeenCalledWith(32, '2026-02-03', currentCardCount);
    });

    it('挿入位置の計算が正確であること', () => {
      const testTasks: Task[] = [
        { ...mockTasks[0], taskId: 40, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 41, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 42, workDate: '2026-02-03' },
        { ...mockTasks[0], taskId: 43, workDate: '2026-02-04' }, // これを真ん中に挿入
      ];

      const element = kanbanMode.render(testTasks, mockGroups);
      container.appendChild(element);

      // 2/4のカードを取得
      const cards = Array.from(element.querySelectorAll('.kanban-mode__card'));
      const draggedCard = cards.find(c => (c as HTMLElement).dataset.taskId === '43') as HTMLElement;
      expect(draggedCard).not.toBeNull();

      // 2/3の列を取得
      const columns = Array.from(element.querySelectorAll('.kanban-mode__column'));
      const targetColumn = columns.find(c => (c as HTMLElement).dataset.dateKey === '2026-02-03') as HTMLElement;
      expect(targetColumn).not.toBeNull();

      const cardContainer = targetColumn.querySelector('.kanban-mode__cards') as HTMLElement;
      const targetCards = cardContainer.querySelectorAll('.kanban-mode__card');

      // ドラッグされたカードを2番目の位置に挿入
      draggedCard.classList.add('kanban-mode__card--dragging');
      if (targetCards[1]) {
        cardContainer.insertBefore(draggedCard, targetCards[1]);
      }

      // データを設定
      const dataMap = new Map<string, string>();
      dataMap.set('text/plain', '43');
      dataMap.set('application/x-task-workdate', '2026-02-04');

      // ドロップイベント
      const dropEvent = createAdvancedDragEvent('drop', dataMap);
      cardContainer.dispatchEvent(dropEvent);

      // insertOrder=1で呼ばれることを確認
      expect(onTaskDateChange).toHaveBeenCalledWith(43, '2026-02-03', 1);
    });
  });
});
