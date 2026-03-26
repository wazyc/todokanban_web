/**
 * TODO Kanban Web かんばんモードコンポーネント
 *
 * タスクをかんばんボード形式で表示するコンポーネント。
 * 過去列 + 今日から2週間分の日付列を表示する。
 */

import { Task, TaskGroup } from '../types';

/**
 * かんばんモードのオプション
 */
export interface KanbanModeOptions {
  /** タスククリック時のコールバック */
  onTaskClick: (task: Task) => void;
  /** タスク日付変更時のコールバック（ドラッグ＆ドロップ） */
  onTaskDateChange?: (taskId: number, newDate: string, insertOrder?: number) => void;
  /** タスク並び替え時のコールバック（同じ日付内での並び替え） */
  onTaskReorder?: (workDate: string, tasksData: Array<{taskId: number; order: number}>) => void;
}

/**
 * 日付を YYYY-MM-DD 形式でフォーマット
 *
 * @param date - 日付オブジェクト
 * @returns YYYY-MM-DD形式の文字列
 */
function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 日付を MM/DD 形式でフォーマット
 *
 * @param date - 日付オブジェクト
 * @returns MM/DD形式の文字列
 */
function formatDateDisplay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}/${day}`;
}

/**
 * 曜日を取得
 *
 * @param date - 日付オブジェクト
 * @returns 曜日文字列
 */
function getWeekday(date: Date): string {
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  return weekdays[date.getDay()];
}

/**
 * 週末かどうかを判定
 *
 * @param date - 日付オブジェクト
 * @returns 週末の場合true
 */
function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/**
 * かんばんモードコンポーネント
 */
export class KanbanMode {
  private options: KanbanModeOptions;
  /** 表示する日数（今日からの日数） */
  private readonly DAYS_TO_SHOW = 14;
  /** グループIDからグループ名へのマップ */
  private groupNameMap: Map<number, string> = new Map();

  /**
   * コンストラクタ
   *
   * @param options - かんばんモードオプション
   */
  constructor(options: KanbanModeOptions) {
    this.options = options;
  }

  /**
   * 日付列のリストを生成
   *
   * @returns 日付配列（今日から2週間分）
   */
  private generateDateColumns(): Date[] {
    const dates: Date[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < this.DAYS_TO_SHOW; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() + i);
      dates.push(date);
    }

    return dates;
  }

  /**
   * 未完了タスクをフィルタリング
   *
   * @param tasks - タスク一覧
   * @returns 未完了タスク一覧
   */
  private filterPendingTasks(tasks: Task[]): Task[] {
    return tasks.filter((task) => task.status !== 'completed');
  }

  /**
   * タスクを日付ごとに分類
   *
   * @param tasks - タスク一覧
   * @param dateColumns - 日付列リスト
   * @returns 日付別タスクマップと過去タスクリスト
   */
  private groupTasksByDate(
    tasks: Task[],
    dateColumns: Date[]
  ): { dateMap: Map<string, Task[]>; pastTasks: Task[] } {
    const dateMap = new Map<string, Task[]>();
    const pastTasks: Task[] = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = formatDateKey(today);

    // 日付列のキーを初期化
    for (const date of dateColumns) {
      dateMap.set(formatDateKey(date), []);
    }

    // タスクを分類
    for (const task of tasks) {
      const taskDateKey = task.workDate;

      if (dateMap.has(taskDateKey)) {
        // 表示範囲内の日付
        const existing = dateMap.get(taskDateKey) || [];
        existing.push(task);
        dateMap.set(taskDateKey, existing);
      } else if (taskDateKey < todayKey) {
        // 過去の日付
        pastTasks.push(task);
      }
      // 範囲外の未来の日付は無視（表示されない）
    }

    return { dateMap, pastTasks };
  }

  /**
   * タスクカードを作成
   *
   * @param task - タスク
   * @returns カード要素
   */
  private createTaskCard(task: Task): HTMLElement {
    const card = document.createElement('div');
    card.className = 'kanban-mode__card';
    card.dataset.taskId = String(task.taskId);
    card.style.borderColor = task.color;

    // descriptionがある場合はツールチップ設定
    if (task.description) {
      card.title = task.description;
    }

    // ドラッグ可能に設定
    card.draggable = true;

    // ドラッグ開始イベント
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer?.setData('text/plain', String(task.taskId));
      e.dataTransfer?.setData('application/x-task-workdate', task.workDate);
      card.classList.add('kanban-mode__card--dragging');
    });

    // ドラッグ終了イベント
    card.addEventListener('dragend', () => {
      card.classList.remove('kanban-mode__card--dragging');
    });

    // タスクグループ名
    const groupName = this.groupNameMap.get(task.groupId);
    if (groupName) {
      const group = document.createElement('div');
      group.className = 'kanban-mode__card-group';
      group.textContent = groupName;
      card.appendChild(group);
    }

    // タスク名
    const name = document.createElement('div');
    name.className = 'kanban-mode__card-name';
    name.textContent = task.taskName;
    card.appendChild(name);

    // 担当者
    const assignee = document.createElement('div');
    assignee.className = 'kanban-mode__card-assignee';
    assignee.textContent = task.assignee || '';
    card.appendChild(assignee);

    // クリックイベント
    card.addEventListener('click', () => {
      this.options.onTaskClick(task);
    });

    return card;
  }

  /**
   * 過去列を作成
   *
   * @param pastTasks - 過去のタスク
   * @returns 過去列要素
   */
  private createPastColumn(pastTasks: Task[]): HTMLElement {
    const column = document.createElement('div');
    column.className = 'kanban-mode__column kanban-mode__column--past';

    // ヘッダー
    const header = document.createElement('div');
    header.className = 'kanban-mode__column-header';
    header.textContent = '過去';
    column.appendChild(header);

    // カードコンテナ
    const cardContainer = document.createElement('div');
    cardContainer.className = 'kanban-mode__cards';

    for (const task of pastTasks) {
      const card = this.createTaskCard(task);
      cardContainer.appendChild(card);
    }

    column.appendChild(cardContainer);

    return column;
  }

  /**
   * ドラッグ中の要素の挿入位置を取得
   *
   * @param container - カードコンテナ
   * @param y - マウスのY座標
   * @returns 挿入位置の要素（末尾の場合はnull）
   */
  private getDragAfterElement(container: HTMLElement, y: number): Element | null {
    const draggableElements = [
      ...container.querySelectorAll('.kanban-mode__card:not(.kanban-mode__card--dragging)')
    ];

    return draggableElements.reduce<{ offset: number; element: Element | null }>(
      (closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;

        if (offset < 0 && offset > closest.offset) {
          return { offset: offset, element: child };
        } else {
          return closest;
        }
      },
      { offset: Number.NEGATIVE_INFINITY, element: null }
    ).element;
  }

  /**
   * 日付列を作成
   *
   * @param date - 日付
   * @param tasks - その日のタスク
   * @param isToday - 今日かどうか
   * @returns 日付列要素
   */
  private createDateColumn(date: Date, tasks: Task[], isToday: boolean): HTMLElement {
    const column = document.createElement('div');
    column.className = 'kanban-mode__column';
    const dateKey = formatDateKey(date);
    column.dataset.dateKey = dateKey;

    if (isToday) {
      column.classList.add('kanban-mode__column--today');
    }

    if (isWeekend(date)) {
      column.classList.add('kanban-mode__column--weekend');
    }

    // ドラッグオーバーイベント（ドロップを許可）
    column.addEventListener('dragover', (e) => {
      e.preventDefault();
      column.classList.add('kanban-mode__column--drag-over');
    });

    // ドラッグ離脱イベント
    column.addEventListener('dragleave', () => {
      column.classList.remove('kanban-mode__column--drag-over');
    });

    // ドロップイベント
    column.addEventListener('drop', (e) => {
      e.preventDefault();
      column.classList.remove('kanban-mode__column--drag-over');
      
      const taskId = Number(e.dataTransfer?.getData('text/plain'));
      const originalWorkDate = e.dataTransfer?.getData('application/x-task-workdate');
      
      if (!taskId || !this.options.onTaskDateChange) return;
      
      // 日付が異なる場合のみ処理（同じ日付内の移動はカードコンテナで処理済み）
      if (originalWorkDate !== dateKey) {
        // 末尾に追加（現在のカード数を取得）
        const currentCards = cardContainer.querySelectorAll('.kanban-mode__card');
        const insertOrder = currentCards.length;
        
        this.options.onTaskDateChange(taskId, dateKey, insertOrder);
      }
    });

    // ヘッダー
    const header = document.createElement('div');
    header.className = 'kanban-mode__column-header';

    const dateText = document.createElement('span');
    dateText.className = 'kanban-mode__column-date';
    dateText.textContent = formatDateDisplay(date);
    header.appendChild(dateText);

    const weekdayText = document.createElement('span');
    weekdayText.className = 'kanban-mode__column-weekday';
    weekdayText.textContent = `（${getWeekday(date)}）`;
    header.appendChild(weekdayText);

    column.appendChild(header);

    // カードコンテナ
    const cardContainer = document.createElement('div');
    cardContainer.className = 'kanban-mode__cards';

    for (const task of tasks) {
      const card = this.createTaskCard(task);
      cardContainer.appendChild(card);
    }

    // カードコンテナにドラッグオーバーイベント（同じ日付内での並び替え用）
    cardContainer.addEventListener('dragover', (e) => {
      e.preventDefault();
      const draggingCard = document.querySelector('.kanban-mode__card--dragging');
      if (!draggingCard) return;

      const afterElement = this.getDragAfterElement(cardContainer, e.clientY);
      if (afterElement == null) {
        cardContainer.appendChild(draggingCard);
      } else {
        cardContainer.insertBefore(draggingCard, afterElement);
      }
    });

    // カードコンテナにドロップイベント（同じ日付内での並び替え用）
    cardContainer.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation(); // 列のドロップイベントを抑制

      const taskId = Number(e.dataTransfer?.getData('text/plain'));
      const originalWorkDate = e.dataTransfer?.getData('application/x-task-workdate');

      if (!taskId) return;

      // カードコンテナ内の全タスク情報を順番に取得（ドロップ後の状態）
      const tasksData: Array<{taskId: number; order: number}> = [];
      const cards = cardContainer.querySelectorAll('.kanban-mode__card');
      cards.forEach((card, index) => {
        const cardTaskId = Number((card as HTMLElement).dataset.taskId);
        if (cardTaskId) {
          tasksData.push({ taskId: cardTaskId, order: index });
        }
      });

      // 日付が異なる場合は日付移動として処理
      if (originalWorkDate && originalWorkDate !== dateKey) {
        if (this.options.onTaskDateChange) {
          // ドロップされたタスクの新しい順序を取得
          const movedTask = tasksData.find(t => t.taskId === taskId);
          const insertOrder = movedTask ? movedTask.order : 0;
          
          this.options.onTaskDateChange(taskId, dateKey, insertOrder);
        }
      } else {
        // 同じ日付内での並び替え
        if (this.options.onTaskReorder) {
          this.options.onTaskReorder(dateKey, tasksData);
        }
      }
    });

    column.appendChild(cardContainer);

    return column;
  }

  /**
   * かんばんモードをレンダリング
   *
   * @param tasks - タスク一覧
   * @param groups - グループ一覧
   * @returns 表示要素
   */
  render(tasks: Task[], groups: TaskGroup[]): HTMLElement {
    const container = document.createElement('div');
    container.className = 'kanban-mode';

    // グループIDからグループ名へのマップを構築
    this.groupNameMap.clear();
    for (const group of groups) {
      this.groupNameMap.set(group.groupId, group.groupName);
    }

    // 日付列を生成
    const dateColumns = this.generateDateColumns();

    // 未完了タスクをフィルタリング
    const pendingTasks = this.filterPendingTasks(tasks);

    // タスクを日付ごとに分類
    const { dateMap, pastTasks } = this.groupTasksByDate(pendingTasks, dateColumns);

    // スクロールコンテナ
    const scrollContainer = document.createElement('div');
    scrollContainer.className = 'kanban-mode__scroll';

    // 過去列を作成
    const pastColumn = this.createPastColumn(pastTasks);
    scrollContainer.appendChild(pastColumn);

    // 今日の日付
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = formatDateKey(today);

    // 日付列を作成
    for (const date of dateColumns) {
      const dateKey = formatDateKey(date);
      const columnTasks = dateMap.get(dateKey) || [];
      const isToday = dateKey === todayKey;
      const column = this.createDateColumn(date, columnTasks, isToday);
      scrollContainer.appendChild(column);
    }

    container.appendChild(scrollContainer);

    return container;
  }
}

export default KanbanMode;
