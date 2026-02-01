/**
 * TODO Kanban Web 通常モードコンポーネント
 *
 * タスク一覧を通常モード（テーブル形式）で表示するコンポーネント。
 * 作業日順表示とタスクグループ順表示をサポートする。
 */

import { Task, TaskGroup, FilterSettings, GroupedTasks } from '../types';

/**
 * 通常モードのオプション
 */
export interface NormalModeOptions {
  /** タスククリック時のコールバック */
  onTaskClick: (task: Task) => void;
  /** グループクリック時のコールバック */
  onGroupClick: (group: TaskGroup) => void;
  /** グループ削除時のコールバック（オプション） */
  onGroupDelete?: (group: TaskGroup) => void;
}

/**
 * 日付をフォーマット
 *
 * @param dateStr - 日付文字列（YYYY-MM-DD形式）
 * @returns フォーマット済み日付（MM/DD形式）
 */
function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}/${day}`;
}

/**
 * 曜日を取得
 *
 * @param dateStr - 日付文字列（YYYY-MM-DD形式）
 * @returns 曜日文字列
 */
function getWeekday(dateStr: string): string {
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  const date = new Date(dateStr);
  return weekdays[date.getDay()];
}

/**
 * 通常モードコンポーネント
 */
export class NormalMode {
  private options: NormalModeOptions;

  /**
   * コンストラクタ
   *
   * @param options - 通常モードオプション
   */
  constructor(options: NormalModeOptions) {
    this.options = options;
  }

  /**
   * 表示用タスクをフィルタリング
   *
   * @param tasks - タスク一覧
   * @param filter - フィルター設定
   * @returns フィルタリング済みタスク一覧
   */
  private filterTasks(tasks: Task[], filter: FilterSettings): Task[] {
    if (filter.showCompleted) {
      return tasks;
    }
    return tasks.filter((task) => task.status !== 'completed');
  }

  /**
   * タスクを作業日順でソート
   *
   * @param tasks - タスク一覧
   * @returns ソート済みタスク一覧
   */
  private sortByDate(tasks: Task[]): Task[] {
    return [...tasks].sort((a, b) => {
      // 作業日で昇順ソート
      const dateCompare = a.workDate.localeCompare(b.workDate);
      if (dateCompare !== 0) return dateCompare;
      // 同じ日付ならグループIDでソート
      return a.groupId - b.groupId;
    });
  }

  /**
   * タスクをグループ別に分類
   *
   * @param tasks - タスク一覧
   * @param groups - グループ一覧
   * @returns グループ別タスク一覧
   */
  private groupByGroup(tasks: Task[], groups: TaskGroup[]): GroupedTasks[] {
    const groupMap = new Map<number, TaskGroup>();
    for (const group of groups) {
      groupMap.set(group.groupId, group);
    }

    const tasksByGroup = new Map<number, Task[]>();
    for (const task of tasks) {
      const existing = tasksByGroup.get(task.groupId) || [];
      existing.push(task);
      tasksByGroup.set(task.groupId, existing);
    }

    const result: GroupedTasks[] = [];
    for (const group of groups) {
      const groupTasks = tasksByGroup.get(group.groupId) || [];
      if (groupTasks.length > 0) {
        // 各グループ内のタスクを作業日順にソート
        const sortedTasks = this.sortByDate(groupTasks);
        result.push({
          group,
          tasks: sortedTasks,
        });
      }
    }

    // グループを最も早い作業日でソート
    result.sort((a, b) => {
      const dateA = a.tasks[0]?.workDate || '';
      const dateB = b.tasks[0]?.workDate || '';
      return dateA.localeCompare(dateB);
    });

    return result;
  }

  /**
   * タスク行を作成
   *
   * @param task - タスク
   * @param group - タスクグループ
   * @param showGroup - グループ列を表示するか
   * @returns タスク行要素
   */
  private createTaskRow(task: Task, group: TaskGroup | undefined, showGroup: boolean): HTMLElement {
    const row = document.createElement('tr');
    row.className = 'normal-mode__task-row';
    row.dataset.taskId = String(task.taskId);

    if (task.status === 'completed') {
      row.classList.add('normal-mode__task-row--completed');
    }

    // 作業日列
    const workDateCell = document.createElement('td');
    workDateCell.className = 'normal-mode__work-date';
    const dateStr = formatDate(task.workDate);
    const weekday = getWeekday(task.workDate);
    workDateCell.textContent = `${dateStr}（${weekday}）`;
    row.appendChild(workDateCell);

    // グループ列（作業日順表示の場合のみ）
    if (showGroup) {
      const groupCell = document.createElement('td');
      groupCell.className = 'normal-mode__group-cell';
      
      const groupLink = document.createElement('a');
      groupLink.className = 'normal-mode__group-link';
      groupLink.href = '#';
      groupLink.textContent = group?.groupName || '';
      groupLink.addEventListener('click', (e) => {
        e.preventDefault();
        if (group) {
          this.options.onGroupClick(group);
        }
      });
      groupCell.appendChild(groupLink);
      row.appendChild(groupCell);
    }

    // タスク名列
    const taskNameCell = document.createElement('td');
    taskNameCell.className = 'normal-mode__task-name-cell';
    
    const taskNameLink = document.createElement('a');
    taskNameLink.className = 'normal-mode__task-name';
    taskNameLink.href = '#';
    taskNameLink.textContent = task.taskName;
    taskNameLink.style.color = task.color;
    taskNameLink.addEventListener('click', (e) => {
      e.preventDefault();
      this.options.onTaskClick(task);
    });
    taskNameCell.appendChild(taskNameLink);
    row.appendChild(taskNameCell);

    // 説明列
    const descCell = document.createElement('td');
    descCell.className = 'normal-mode__description';
    descCell.textContent = task.description || '';
    row.appendChild(descCell);

    // 担当者列
    const assigneeCell = document.createElement('td');
    assigneeCell.className = 'normal-mode__assignee';
    assigneeCell.textContent = task.assignee || '';
    row.appendChild(assigneeCell);

    // 状態列
    const statusCell = document.createElement('td');
    statusCell.className = 'normal-mode__status';
    const statusBadge = document.createElement('span');
    statusBadge.className = `badge badge--${task.status === 'completed' ? 'completed' : 'pending'}`;
    
    // 完了の場合は完了日も表示
    if (task.status === 'completed' && task.completedDate) {
      statusBadge.textContent = `完了 ${task.completedDate}`;
    } else {
      statusBadge.textContent = task.status === 'completed' ? '完了' : '未実施';
    }
    
    statusCell.appendChild(statusBadge);
    row.appendChild(statusCell);

    return row;
  }

  /**
   * テーブルヘッダーを作成
   *
   * @param showGroup - グループ列を表示するか
   * @returns テーブルヘッダー要素
   */
  private createTableHeader(showGroup: boolean): HTMLElement {
    const thead = document.createElement('thead');
    const row = document.createElement('tr');

    const headers = ['作業日'];
    if (showGroup) {
      headers.push('グループ');
    }
    headers.push('タスク名', '説明', '担当者', '状態');

    for (const header of headers) {
      const th = document.createElement('th');
      th.textContent = header;
      row.appendChild(th);
    }

    thead.appendChild(row);
    return thead;
  }

  /**
   * 作業日順表示をレンダリング
   *
   * @param tasks - タスク一覧
   * @param groups - グループ一覧
   * @returns 表示要素
   */
  private renderDateOrder(tasks: Task[], groups: TaskGroup[]): HTMLElement {
    const container = document.createElement('div');
    container.className = 'normal-mode__date-view';

    if (tasks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'normal-mode__empty';
      empty.textContent = '表示するタスクがありません';
      container.appendChild(empty);
      return container;
    }

    const groupMap = new Map<number, TaskGroup>();
    for (const group of groups) {
      groupMap.set(group.groupId, group);
    }

    const sortedTasks = this.sortByDate(tasks);

    const table = document.createElement('table');
    table.className = 'normal-mode__table';

    const thead = this.createTableHeader(true);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const task of sortedTasks) {
      const group = groupMap.get(task.groupId);
      const row = this.createTaskRow(task, group, true);
      tbody.appendChild(row);
    }
    table.appendChild(tbody);

    container.appendChild(table);
    return container;
  }

  /**
   * タスクグループ順表示をレンダリング
   *
   * @param tasks - タスク一覧
   * @param groups - グループ一覧
   * @returns 表示要素
   */
  private renderGroupOrder(tasks: Task[], groups: TaskGroup[]): HTMLElement {
    const container = document.createElement('div');
    container.className = 'normal-mode__group-view';

    const groupedTasks = this.groupByGroup(tasks, groups);

    if (groupedTasks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'normal-mode__empty';
      empty.textContent = '表示するタスクがありません';
      container.appendChild(empty);
      return container;
    }

    for (const { group, tasks: groupTasks } of groupedTasks) {
      const section = document.createElement('div');
      section.className = 'normal-mode__group';
      section.dataset.groupId = String(group.groupId);

      // グループヘッダー
      const header = document.createElement('div');
      header.className = 'normal-mode__group-header';

      const groupNameLink = document.createElement('a');
      groupNameLink.className = 'normal-mode__group-name';
      groupNameLink.href = '#';
      groupNameLink.textContent = group.groupName || '（グループ名なし）';
      groupNameLink.addEventListener('click', (e) => {
        e.preventDefault();
        this.options.onGroupClick(group);
      });
      header.appendChild(groupNameLink);

      // グループの完了状況
      const statusText = document.createElement('span');
      statusText.className = 'normal-mode__group-status';
      statusText.textContent = `（${group.completedTasks}/${group.totalTasks}完了）`;
      header.appendChild(statusText);

      // 未実施タスクがない場合のみ削除ボタンを表示（右端に配置）
      const pendingCount = group.totalTasks - group.completedTasks;
      if (pendingCount === 0 && this.options.onGroupDelete) {
        // スペーサーで右端に押し出す
        const spacer = document.createElement('div');
        spacer.className = 'normal-mode__group-header-spacer';
        header.appendChild(spacer);

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'btn btn--sm btn--danger normal-mode__group-delete';
        deleteButton.textContent = 'このタスクグループを削除する';
        deleteButton.dataset.testid = `delete-group-${group.groupId}`;
        deleteButton.addEventListener('click', (e) => {
          e.stopPropagation();
          this.options.onGroupDelete!(group);
        });
        header.appendChild(deleteButton);
      }

      section.appendChild(header);

      // タスクテーブル
      const table = document.createElement('table');
      table.className = 'normal-mode__table';

      const thead = this.createTableHeader(false);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      for (const task of groupTasks) {
        const row = this.createTaskRow(task, group, false);
        tbody.appendChild(row);
      }
      table.appendChild(tbody);

      section.appendChild(table);
      container.appendChild(section);
    }

    return container;
  }

  /**
   * 通常モードをレンダリング
   *
   * @param tasks - タスク一覧
   * @param groups - グループ一覧
   * @param filter - フィルター設定
   * @returns 表示要素
   */
  render(tasks: Task[], groups: TaskGroup[], filter: FilterSettings): HTMLElement {
    const container = document.createElement('div');
    container.className = 'normal-mode';

    // フィルタリング
    const filteredTasks = this.filterTasks(tasks, filter);

    // ソート順に応じてレンダリング
    if (filter.sortOrder === 'date') {
      const content = this.renderDateOrder(filteredTasks, groups);
      container.appendChild(content);
    } else {
      const content = this.renderGroupOrder(filteredTasks, groups);
      container.appendChild(content);
    }

    return container;
  }
}

export default NormalMode;
